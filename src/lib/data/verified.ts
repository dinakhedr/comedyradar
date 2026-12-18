import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE } from "./home";

/** Published, verified pages: what the yellow seal needs (Dina, 2026-12-19, option A). */
export type VerifiedPages = {
  /** "comedian:<slug>", "group:<slug>" and "venue:<slug>". */
  keys: string[];
  /** Names as shows list them (lineups are names only). */
  names: string[];
};

/**
 * Comedians, groups and venues with the verified switch on. Approving a claim can turn it on
 * (admin review), so pages run by their own people carry the seal everywhere.
 */
export async function getVerifiedPages(): Promise<VerifiedPages> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("profiles");
  const db = createPublicClient();
  if (!db) return { keys: [], names: [] };
  const [comedians, groups, venues] = await Promise.all([
    db.from("comedians").select("name, slug").eq("status", "published").eq("verified", true).limit(2000),
    db.from("comedy_groups").select("name, slug").eq("status", "published").eq("verified", true).limit(2000),
    // venues.verified comes with the 2026-12-19 migration; until it runs this query errors and venues get no seal.
    db.from("venues").select("slug").eq("status", "published").eq("verified", true).limit(2000),
  ]);
  if (comedians.error) console.error("getVerifiedPages comedians", comedians.error.message);
  if (groups.error) console.error("getVerifiedPages groups", groups.error.message);
  const c = (comedians.data ?? []) as { name: string; slug: string }[];
  const g = (groups.data ?? []) as { name: string; slug: string }[];
  const v = (venues.error ? [] : (venues.data ?? [])) as { slug: string }[];
  return {
    keys: [...c.map((r) => `comedian:${r.slug}`), ...g.map((r) => `group:${r.slug}`), ...v.map((r) => `venue:${r.slug}`)],
    names: [...c, ...g].map((r) => r.name),
  };
}
