/**
 * Instagram followers on the super admin Insights tab: the pure pieces
 * (reading Instagram's answer, the token fingerprint, the period numbers).
 * The server side lives in instagram-server.ts.
 */

/** The @comedy_radar numbers Instagram gives back. */
export type InstagramCount = { username: string | null; followers: number; follows: number | null; posts: number | null };

const whole = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** Instagram user tokens start with "IG" (Facebook and system-user tokens start with "EAA"). */
export const isInstagramToken = (token: string) => token.startsWith("IG");

/** Picks the Instagram account id from /me/assigned_instagram_accounts: the one named `prefer`, else the only/first one. */
export function pickInstagramAccount(body: unknown, prefer: string): string | null {
  const list = body && typeof body === "object" && Array.isArray((body as { data?: unknown }).data) ? (body as { data: unknown[] }).data : [];
  const accounts = list.filter(
    (a): a is { id: string; username?: unknown } => !!a && typeof a === "object" && typeof (a as { id?: unknown }).id === "string" && /^\d+$/.test((a as { id: string }).id),
  );
  return (accounts.find((a) => a.username === prefer) ?? accounts[0])?.id ?? null;
}

/** Reads GET /{ig-user-id}?fields=username,followers_count,follows_count,media_count. Null when followers are missing. */
export function parseInstagramMe(body: unknown): InstagramCount | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const followers = whole(b.followers_count);
  if (followers === null) return null;
  return {
    username: typeof b.username === "string" ? b.username.slice(0, 60) : null,
    followers,
    follows: whole(b.follows_count),
    posts: whole(b.media_count),
  };
}

/** Instagram's error text, short and without anything that looks like a token. */
export function instagramError(body: unknown, status: number): string {
  const msg =
    body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object" && "message" in body.error
      ? String((body.error as { message: unknown }).message)
      : `Instagram answered ${status}`;
  return msg.replace(/[A-Za-z0-9_-]{40,}/g, "…").slice(0, 300);
}

/** Days left from a refresh answer's expires_in (seconds), as a Cairo day; null when missing. */
export function tokenEnds(expiresIn: unknown, now: Date): string | null {
  if (typeof expiresIn !== "number" || !(expiresIn > 0)) return null;
  return new Date(now.getTime() + expiresIn * 1000).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

export type FollowerDay = { day: string; followers: number; posts: number | null; estimated?: boolean };
export type InstagramStatus = {
  checked_at: string;
  ok: boolean;
  message: string | null;
  username: string | null;
  token_since: string | null;
  token_ends: string | null;
  backfilled_at?: string | null;
  backfill_note?: string | null;
};
export type InstagramInsights = { days: FollowerDay[]; before: number | null; status: InstagramStatus | null };

/** Latest count, and the change over the period (against the last count before it, or the first day in it). */
export function followerNumbers(ig: InstagramInsights) {
  const last = ig.days.at(-1)?.followers ?? null;
  const start = ig.before ?? ig.days[0]?.followers ?? null;
  return { now: last, gained: last !== null && start !== null && (ig.before !== null || ig.days.length > 1) ? last - start : null };
}

/** The day a token stops working, when known (system-user tokens set to "Never" have none). */
export function tokenDeadline(status: InstagramStatus | null): string | null {
  return status?.token_ends ?? null;
}

/** Days from today to a deadline (negative once passed). */
export function daysUntil(day: string, today: string) {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/**
 * Reads GET /{ig-user-id}/insights?metric=follower_count&period=day: new followers per
 * day. Instagram stamps each value with the end of its day (end_time, US Pacific
 * midnight), so the value belongs to the calendar day before end_time.
 */
export function parseNewFollowers(body: unknown): { day: string; gained: number }[] {
  const data = body && typeof body === "object" && Array.isArray((body as { data?: unknown }).data) ? (body as { data: unknown[] }).data : [];
  const metric = data.find((m) => !!m && typeof m === "object" && (m as { name?: unknown }).name === "follower_count") as
    | { values?: unknown }
    | undefined;
  const values = Array.isArray(metric?.values) ? metric.values : [];
  const out = new Map<string, number>();
  for (const v of values) {
    if (!v || typeof v !== "object") continue;
    const { value, end_time } = v as { value?: unknown; end_time?: unknown };
    if (typeof value !== "number" || !Number.isFinite(value) || typeof end_time !== "string") continue;
    const end = Date.parse(end_time);
    if (Number.isNaN(end)) continue;
    const day = new Date(end - 12 * 3_600_000).toISOString().slice(0, 10);
    out.set(day, Math.max(0, Math.round(value)));
  }
  return [...out].map(([day, gained]) => ({ day, gained })).sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Estimated follower count at the end of each past day: today's count minus the new
 * followers of every later day. Days on or after `today` are left out.
 */
export function rebuildFollowers(current: number, gains: { day: string; gained: number }[], today: string) {
  const past = gains.filter((g) => g.day < today).sort((a, b) => b.day.localeCompare(a.day));
  const out: { day: string; followers: number }[] = [];
  let count = current;
  for (const g of past) {
    out.push({ day: g.day, followers: Math.max(0, count) });
    count -= g.gained;
  }
  return out.reverse();
}

/** True when the past month still needs rebuilding and the last try was over 10 minutes ago. */
export function backfillDue(status: InstagramStatus | null, now = Date.now()) {
  return !!status && !status.backfilled_at && now - Date.parse(status.checked_at) > 10 * 60_000;
}
