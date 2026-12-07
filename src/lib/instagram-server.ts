import "server-only";
import { createHash } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { instagramError, parseInstagramMe, tokenEnds } from "@/lib/instagram";

/**
 * Saves today's @comedy_radar follower count (Insights). Called by the daily
 * schedule (/api/jobs/instagram) and, as a fallback, when the super admin opens
 * Insights and today has no count yet. The token stays in the IG_ACCESS_TOKEN
 * environment variable (Vercel only); only a short fingerprint is saved.
 */

const cairoDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

function serverDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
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
  const { data: old } = await db.from("instagram_status").select("token_tag, token_since, token_ends").eq("id", 1).maybeSingle();
  const sameToken = old?.token_tag === tag;
  const since: string = sameToken && old?.token_since ? old.token_since : day;
  let ends: string | null = sameToken ? (old?.token_ends ?? null) : null;

  let result: SaveResult;
  let username: string | null = null;
  try {
    const q = new URLSearchParams({ fields: "username,followers_count,follows_count,media_count", access_token: token });
    const { res, body } = await getJson(`https://graph.instagram.com/me?${q}`);
    const count = res.ok ? parseInstagramMe(body) : null;
    if (!count) {
      result = { ok: false, message: res.ok ? "Instagram did not send a follower count" : instagramError(body, res.status) };
    } else {
      username = count.username;
      const { error } = await db
        .from("instagram_daily")
        .upsert({ day, followers: count.followers, follows: count.follows, posts: count.posts, saved_at: now.toISOString() });
      result = error ? { ok: false, message: `Could not save: ${error.message}`.slice(0, 300) } : { ok: true, followers: count.followers };

      // Ask Instagram to give the token 60 more days. This only works on a token at
      // least a day old; when the answer is the same token, keep its new end date.
      const r = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
      const refresh = await getJson(`https://graph.instagram.com/refresh_access_token?${r}`).catch(() => null);
      const rb = refresh?.body as { access_token?: unknown; expires_in?: unknown } | null | undefined;
      if (refresh?.res.ok && rb?.access_token === token) ends = tokenEnds(rb.expires_in, now) ?? ends;
    }
  } catch (e) {
    result = { ok: false, message: e instanceof Error && e.name === "TimeoutError" ? "Instagram did not answer in time" : "Could not reach Instagram" };
  }

  await db.from("instagram_status").upsert({
    id: 1,
    checked_at: now.toISOString(),
    ok: result.ok,
    message: result.ok ? null : result.message,
    ...(username ? { username } : {}),
    token_tag: tag,
    token_since: since,
    token_ends: ends,
  });
  return result;
}

/** True when today already has a count (so opening Insights doesn't ask Instagram again). */
export async function hasInstagramToday(now = new Date()) {
  const db = serverDb();
  if (!db) return true;
  const { data } = await db.from("instagram_daily").select("day").eq("day", cairoDay(now)).maybeSingle();
  return !!data;
}
