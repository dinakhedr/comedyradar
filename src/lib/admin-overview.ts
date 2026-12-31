/**
 * Admin Overview (upgrade, Dina 9 Dec 2026): small rules behind the number cards
 * and the Needs attention section, kept here so they can be tested.
 */
import { daysUntil } from "@/lib/instagram";
import type { GoogleStatus } from "@/lib/google-search";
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
 * no token in Vercel, the last check failed, a missed automatic save (they run every
 * 12 hours), no check for 2 days, or the token runs out within 14 days.
 */
export function instagramProblem(ig: Attention["instagram"], connected: boolean, now: Date, today: string, autoAt: string | null = null): string | null {
  if (!connected) return "Not connected. Add IG_ACCESS_TOKEN in Vercel.";
  if (!ig) return "No follower count saved yet.";
  if (!ig.ok) return `The last check did not work${ig.message ? `: ${ig.message}` : "."}`;
  if (autoAt && now.getTime() - Date.parse(autoAt) > 13 * 3_600_000)
    return `The automatic save has not worked since ${cairoTime(autoAt)}. Something may be blocking it, such as a firewall rule in Vercel.`;
  if (now.getTime() - Date.parse(ig.checked_at) > 2 * 86_400_000) return "No follower count saved for over 2 days.";
  if (ig.token_ends) {
    const left = daysUntil(ig.token_ends, today);
    if (left < 0) return "The Instagram token has run out. Make a new one in Meta.";
    if (left <= 14) return `The Instagram token runs out in ${plural(left, "day")}. Make a new one in Meta.`;
  }
  return null;
}

/** "Thu 31 Dec, 12:01" in Cairo. */
export const cairoTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" }).replace(",", "");

/** Why the last Google check can't be used, or null. */
const googleDown = (g: GoogleStatus | null) => (!g ? "Not checked yet." : !g.ok || !g.report ? (g.message ?? "The last check did not work.") : null);

/** What is wrong with the main pages on Google, or null when all are there. */
export function pagesProblem(g: GoogleStatus | null): string | null {
  const down = googleDown(g);
  if (down) return down;
  const { checked, missing } = g!.report!.main;
  if (missing.length) return `${plural(missing.length, "main page")} not on Google.`;
  return checked ? null : "Google did not answer about the pages.";
}

/** What is wrong with the sitemap, or null when Google read it in the last 14 days without errors. */
export function sitemapProblem(g: GoogleStatus | null, now: Date): string | null {
  const down = googleDown(g);
  if (down) return down;
  const { sitemap } = g!.report!;
  if (!sitemap) return "Search Console has no sitemap for the site.";
  if (sitemap.errors > 0) return `Google found ${plural(sitemap.errors, "error")} in the sitemap.`;
  if (!sitemap.read_at) return "Google has not read the sitemap yet.";
  if (now.getTime() - Date.parse(sitemap.read_at) > 14 * 86_400_000) return `Google has not read the sitemap since ${cairoTime(sitemap.read_at)}.`;
  return null;
}

/** Supabase Free plan limits, and the share of them at which the card turns pink. */
export const STORAGE_LIMITS = { db: 500 * 1024 ** 2, files: 1024 ** 3 };
export const STORAGE_WARN = 50;

/** Percent of a limit in use: "<1%" sizes round up to 1 so a bar is never empty by mistake. */
export const usedPercent = (bytes: number, limit: number) => (bytes <= 0 ? 0 : Math.max(1, Math.round((bytes / limit) * 100)));

/** How many Needs attention cards have something to fix (Site health counts its own). */
export function problemCount(a: Attention) {
  const queue = a.queue.reduce((n, q) => n + q.count, 0);
  return [
    queue,
    a.no_ticket.count,
    a.no_poster.count,
    emptySlides(a) + a.spotlight_ending.length,
    a.messages.count,
    a.no_manager.count,
    a.tours_done.count,
  ].filter((n) => n > 0).length;
}
