/**
 * Admin Overview (upgrade, Dina 9 Dec 2026): small rules behind the number cards
 * and the Needs attention section, kept here so they can be tested.
 */
import { daysUntil } from "@/lib/instagram";
import type { Attention } from "@/lib/data/admin";

/** Followers gained between two counts; null when either is missing. */
export const followerGain = (start: number | null, end: number | null) => (start === null || end === null ? null : end - start);

/** "▲ 3", "▼ 2" or "No change". */
export const gainText = (n: number) => (n > 0 ? `▲ ${n.toLocaleString("en")}` : n < 0 ? `▼ ${Math.abs(n).toLocaleString("en")}` : "No change");

/** "1 show" / "3 shows". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/** Empty homepage Spotlight slides (never below 0). */
export const emptySlides = (a: Pick<Attention, "spotlight_slides" | "spotlight_live">) => Math.max(0, (a.spotlight_slides ?? 5) - (a.spotlight_live ?? 0));

/**
 * What is wrong with the Instagram link, in plain words, or null when it is fine:
 * no token in Vercel, the last check failed, no check for 2 days, or the token runs
 * out within 14 days.
 */
export function instagramProblem(ig: Attention["instagram"], connected: boolean, now: Date, today: string): string | null {
  if (!connected) return "Not connected. Add IG_ACCESS_TOKEN in Vercel.";
  if (!ig) return "No follower count saved yet.";
  if (!ig.ok) return `The last check did not work${ig.message ? `: ${ig.message}` : "."}`;
  if (now.getTime() - Date.parse(ig.checked_at) > 2 * 86_400_000) return "No follower count saved for over 2 days.";
  if (ig.token_ends) {
    const left = daysUntil(ig.token_ends, today);
    if (left < 0) return "The Instagram token has run out. Make a new one in Meta.";
    if (left <= 14) return `The Instagram token runs out in ${plural(left, "day")}. Make a new one in Meta.`;
  }
  return null;
}

/** How many Needs attention cards have something to fix. */
export function problemCount(a: Attention, igProblem: string | null) {
  const queue = a.queue.reduce((n, q) => n + q.count, 0);
  return [
    queue,
    a.no_ticket.count,
    a.no_poster.count,
    emptySlides(a) + a.spotlight_ending.length,
    a.messages.count,
    a.no_manager.count,
    a.errors.count,
    a.tours_done.count,
    igProblem ? 1 : 0,
  ].filter((n) => n > 0).length;
}
