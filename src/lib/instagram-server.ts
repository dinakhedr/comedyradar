import "server-only";
import { createHash } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/insights";
import { instagramError, isInstagramToken, parseInstagramMe, parseNewFollowers, pickInstagramAccount, rebuildFollowers, tokenEnds } from "@/lib/instagram";

/**
 * Saves today's @comedy_radar follower count (Insights). Called by the daily
 * schedule (/api/jobs/instagram) and, as a fallback, when the super admin opens
 * Insights and today has no count yet. The token (a Meta system-user token) stays in
 * the IG_ACCESS_TOKEN environment variable (Vercel only); only a short fingerprint is saved.
 */

const cairoDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

function serverDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Two kinds of token come out of Meta's dashboard:
// - Instagram user tokens (start with "IG"): read on graph.instagram.com, last 60 days
//   and can be extended once a day with refresh_access_token.
// - Facebook/system-user tokens (start with "EAA"): read on graph.facebook.com. /me is
//   the system user there, so the account comes from /me/assigned_instagram_accounts.
// IG_USER_ID (the number Meta shows under the account) skips the lookup.
const FB_GRAPH = "https://graph.facebook.com/v27.0";
const IG_GRAPH = "https://graph.instagram.com";
const graphFor = (token: string) => (isInstagramToken(token) ? IG_GRAPH : FB_GRAPH);

async function instagramAccountId(token: string): Promise<string | null> {
  const fixed = process.env.IG_USER_ID?.trim();
  if (fixed && /^\d+$/.test(fixed)) return fixed;
  if (isInstagramToken(token)) return "me";
  const q = new URLSearchParams({ fields: "id,username", access_token: token });
  const { res, body } = await getJson(`${FB_GRAPH}/me/assigned_instagram_accounts?${q}`);
  if (!res.ok) throw Object.assign(new Error(instagramError(body, res.status)), { name: "InstagramError" });
  return pickInstagramAccount(body, "comedy_radar");
}

/** Asks Instagram for 60 more days (works on a token at least a day old). Returns the new end day when the token string stays the same. */
async function refreshInstagramToken(token: string, now: Date): Promise<string | null> {
  const r = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const refresh = await getJson(`${IG_GRAPH}/refresh_access_token?${r}`).catch(() => null);
  const rb = refresh?.body as { access_token?: unknown; expires_in?: unknown } | null | undefined;
  return refresh?.res.ok && rb?.access_token === token ? tokenEnds(rb.expires_in, now) : null;
}

export const instagramConnected = () => !!process.env.IG_ACCESS_TOKEN;

async function getJson(url: string) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const body: unknown = await res.json().catch(() => null);
  return { res, body };
}

export type SaveResult = { ok: true; followers: number } | { ok: false; message: string };

export async function saveInstagramToday(now = new Date()): Promise<SaveResult> {
  const token = process.env.IG_ACCESS_TOKEN;
  const db = serverDb();
  if (!token) return { ok: false, message: "IG_ACCESS_TOKEN is not set" };
  if (!db) return { ok: false, message: "SUPABASE_SECRET_KEY is not set" };

  const tag = createHash("sha256").update(token).digest("hex").slice(0, 12);
  const day = cairoDay(now);
  const { data: old } = await db.from("instagram_status").select("token_tag, token_since, token_ends, backfilled_at").eq("id", 1).maybeSingle();
  const sameToken = old?.token_tag === tag;
  const since: string = sameToken && old?.token_since ? old.token_since : day;
  let ends: string | null = sameToken ? (old?.token_ends ?? null) : null;
  if (!ends && isInstagramToken(token)) ends = addDays(since, 60);

  let result: SaveResult;
  let username: string | null = null;
  let backfill: { backfilled_at?: string; backfill_note: string | null } | null = null;
  try {
    const id = await instagramAccountId(token);
    if (!id) {
      result = { ok: false, message: "No Instagram account is shared with this token. Add @comedy_radar to the token in Meta." };
    } else {
      const q = new URLSearchParams({ fields: "username,followers_count,follows_count,media_count", access_token: token });
      const { res, body } = await getJson(`${graphFor(token)}/${id}?${q}`);
      const count = res.ok ? parseInstagramMe(body) : null;
      if (!count) {
        result = { ok: false, message: res.ok ? "Instagram did not send a follower count" : instagramError(body, res.status) };
      } else {
        username = count.username;
        const { error } = await db
          .from("instagram_daily")
          .upsert({ day, followers: count.followers, follows: count.follows, posts: count.posts, saved_at: now.toISOString() });
        result = error ? { ok: false, message: `Could not save: ${error.message}`.slice(0, 300) } : { ok: true, followers: count.followers };
        if (isInstagramToken(token)) ends = (await refreshInstagramToken(token, now)) ?? ends;
        if (!error && !old?.backfilled_at) backfill = await rebuildPastMonth(db, token, id, count.followers, now);
      }
    }
  } catch (e) {
    result = {
      ok: false,
      message:
        e instanceof Error && e.name === "InstagramError"
          ? e.message
          : e instanceof Error && e.name === "TimeoutError"
            ? "Instagram did not answer in time"
            : "Could not reach Instagram",
    };
  }

  const { error: statusError } = await db.from("instagram_status").upsert({
    id: 1,
    checked_at: now.toISOString(),
    ok: result.ok,
    message: result.ok ? null : result.message,
    ...(username ? { username } : {}),
    token_tag: tag,
    token_since: since,
    token_ends: ends,
    ...(backfill ?? {}),
  });
  if (statusError) console.error("instagram_status", statusError.message);
  return result;
}

type Db = NonNullable<ReturnType<typeof serverDb>>;

/**
 * Once: rebuilds the last 30 days from Instagram's daily "new followers" insight
 * (needs the insights permission on the token). Real daily counts are never replaced.
 */
async function rebuildPastMonth(db: Db, token: string, id: string, current: number, now: Date) {
  try {
    const until = Math.floor(now.getTime() / 1000);
    const q = new URLSearchParams({
      metric: "follower_count",
      period: "day",
      since: String(until - 29 * 86_400),
      until: String(until),
      access_token: token,
    });
    const { res, body } = await getJson(`${graphFor(token)}/${id}/insights?${q}`);
    if (!res.ok) return { backfill_note: `Past days not rebuilt: ${instagramError(body, res.status)}` };
    const today = cairoDay(now);
    const rows = rebuildFollowers(current, parseNewFollowers(body), today);
    if (!rows.length) return { backfill_note: "Instagram sent no past days to rebuild from." };
    const { data: real } = await db.from("instagram_daily").select("day").lt("day", today).eq("estimated", false);
    const keep = new Set((real ?? []).map((r: { day: string }) => r.day));
    const add = rows.filter((r) => !keep.has(r.day)).map((r) => ({ ...r, estimated: true, saved_at: now.toISOString() }));
    const { error } = add.length ? await db.from("instagram_daily").upsert(add) : { error: null };
    if (error) return { backfill_note: `Past days not saved: ${error.message}`.slice(0, 300) };
    return { backfilled_at: now.toISOString(), backfill_note: null };
  } catch {
    return { backfill_note: "Could not reach Instagram for past days." };
  }
}

/** Notes that the schedule itself worked, so Overview can warn when it stops (opening Insights saves too, which hid it before). */
export async function markInstagramAutoSave(now = new Date()) {
  const { error } = (await serverDb()?.from("instagram_status").update({ auto_at: now.toISOString() }).eq("id", 1)) ?? {};
  if (error) console.error("instagram_status auto_at", error.message);
}

/** True when today already has a count (so opening Insights doesn't ask Instagram again). */
export async function hasInstagramToday(now = new Date()) {
  const db = serverDb();
  if (!db) return true;
  const { data } = await db.from("instagram_daily").select("day").eq("day", cairoDay(now)).maybeSingle();
  return !!data;
}
