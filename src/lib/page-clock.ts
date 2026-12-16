import "server-only";
import { cacheLife } from "next/cache";
import { clockCacheLife } from "@/lib/page-cache-life";

/**
 * "Now" for public pages (Dina, 2026-12-16). Read through the cache so a page that
 * needs the time (TONIGHT, ENDED, past or upcoming) can still be saved and reused.
 * A plain `new Date()` made every visit also try to save the page, fail, log an error
 * and build it again, which used up the Vercel CPU limit. The saved time lasts an hour
 * but never past midnight in Cairo, and a page lives no longer than the time it used.
 */
export async function pageNow(): Promise<Date> {
  return new Date(await cachedNow());
}

async function cachedNow(): Promise<number> {
  "use cache";
  const now = Date.now();
  cacheLife(clockCacheLife(new Date(now)));
  return now;
}
