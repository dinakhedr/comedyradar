import { cairoMidnight, cairoParts } from "./dates";

export type CacheProfile = { stale: number; revalidate: number; expire: number };

/** Saved public pages refresh every hour (Dina, 2026-12-16). */
export const PAGE_CACHE: CacheProfile = { stale: 300, revalidate: 3600, expire: 86400 };

/** Seconds from `now` until the next midnight in Cairo. */
export function secondsToCairoMidnight(now: Date): number {
  const t = cairoParts(now);
  const next = cairoMidnight(t.year, t.month, t.day + 1);
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 1000));
}

/**
 * How long a saved page that shows the time may live: an hour, but never past
 * midnight in Cairo, so TONIGHT and day labels switch right after 12:00 AM (Dina,
 * 2026-12-16). Near midnight the copy fully expires then, so nobody is served
 * yesterday's page while a new one is built.
 */
export function clockCacheLife(now: Date): CacheProfile {
  const left = secondsToCairoMidnight(now);
  if (left >= PAGE_CACHE.revalidate) return PAGE_CACHE;
  return { stale: Math.min(PAGE_CACHE.stale, left), revalidate: left, expire: left };
}
