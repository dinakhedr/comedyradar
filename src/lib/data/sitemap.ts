import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE } from "./home";

export type SitemapRow = { slug: string; updated_at?: string | null };
export type SitemapData = {
  shows: SitemapRow[];
  tours: SitemapRow[];
  comedians: SitemapRow[];
  groups: SitemapRow[];
  venues: SitemapRow[];
  /** Cities that have upcoming shows (/shows/city/[slug]). */
  cities: string[];
};

const EMPTY: SitemapData = { shows: [], tours: [], comedians: [], groups: [], venues: [], cities: [] };

/**
 * Every public page for sitemap.xml. Uses the public client, so only published
 * rows come back (RLS). Shows: upcoming ones only, so Google spends its visits
 * on pages people can still buy tickets for (past show pages stay online).
 */
export async function getSitemapData(): Promise<SitemapData> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "tours", "profiles", "cities", "venues");
  const db = createPublicClient();
  if (!db) return EMPTY;
  const now = new Date().toISOString();
  const [shows, tours, comedians, groups, venues, cities] = await Promise.all([
    db
      .from("shows")
      .select("slug, updated_at")
      .in("status", ["published", "sold_out"])
      .gte("starts_at", now)
      .order("starts_at")
      .limit(5000),
    db.from("tours").select("slug").eq("status", "published").limit(5000),
    db.from("comedians").select("slug, updated_at").eq("status", "published").limit(5000),
    db.from("comedy_groups").select("slug, updated_at").eq("status", "published").limit(5000),
    db.from("venues").select("slug").eq("status", "published").limit(5000),
    db.from("v_upcoming_shows").select("city_slug").limit(5000),
  ]);
  for (const [name, r] of Object.entries({ shows, tours, comedians, groups, venues, cities })) {
    if (r.error) console.error(`sitemap ${name}`, r.error.message);
  }
  return {
    shows: (shows.data ?? []) as SitemapRow[],
    tours: (tours.data ?? []) as SitemapRow[],
    comedians: (comedians.data ?? []) as SitemapRow[],
    groups: (groups.data ?? []) as SitemapRow[],
    venues: (venues.data ?? []) as SitemapRow[],
    cities: [...new Set(((cities.data ?? []) as { city_slug: string | null }[]).map((c) => c.city_slug).filter((s): s is string => !!s))],
  };
}
