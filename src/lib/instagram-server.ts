import "server-only";
import { createHash } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { instagramError, parseInstagramMe, pickInstagramAccount } from "@/lib/instagram";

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

// Meta's "Instagram API with Unified login": a system-user token (does not expire)
// read on graph.facebook.com. /me is the system user, so the Instagram account is
// found in /me/assigned_instagram_accounts (or set IG_USER_ID to skip that call).
const GRAPH = "https://graph.facebook.com/v27.0";

async function instagramAccountId(token: string): Promise<string | null> {
  const fixed = process.env.IG_USER_ID?.trim();
  if (fixed && /^\d+$/.test(fixed)) return fixed;
  const q = new URLSearchParams({ fields: "id,username", access_token: token });
  const { res, body } = await getJson(`${GRAPH}/me/assigned_instagram_accounts?${q}`);
  if (!res.ok) throw Object.assign(new Error(instagramError(body, res.status)), { name: "InstagramError" });
  return pickInstagramAccount(body, "comedy_radar");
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
  const ends: string | null = sameToken ? (old?.token_ends ?? null) : null;

  let result: SaveResult;
  let username: string | null = null;
  try {
    const id = await instagramAccountId(token);
    if (!id) {
      result = { ok: false, message: "No Instagram account is shared with this token. Add @comedy_radar to the token in Meta." };
    } else {
      const q = new URLSearchParams({ fields: "username,followers_count,follows_count,media_count", access_token: token });
      const { res, body } = await getJson(`${GRAPH}/${id}?${q}`);
      const count = res.ok ? parseInstagramMe(body) : null;
      if (!count) {
        result = { ok: false, message: res.ok ? "Instagram did not send a follower count" : instagramError(body, res.status) };
      } else {
        username = count.username;
        const { error } = await db
          .from("instagram_daily")
          .upsert({ day, followers: count.followers, follows: count.follows, posts: count.posts, saved_at: now.toISOString() });
        result = error ? { ok: false, message: `Could not save: ${error.message}`.slice(0, 300) } : { ok: true, followers: count.followers };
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
