import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE, SHOW_COLUMNS } from "./home";
import { comediansOnly } from "./group-names";
import type { ShowRow } from "./types";

/**
 * Data for homepage v3 ("radar and scanning", Dina 2026-12-12).
 * Coming up this week: the homepage shows between two Cairo midnights.
 * The caller passes the dates, so the cache is keyed by day.
 */
export async function getWeekShows(fromIso: string, toIso: string): Promise<ShowRow[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  if (!db) return [];
  const { data, error } = await db
    .from("v_upcoming_shows")
    .select(SHOW_COLUMNS)
    .gte("starts_at", fromIso)
    .lt("starts_at", toIso)
    .eq("on_homepage", true)
    .order("starts_at")
    .limit(200);
  if (error) console.error("getWeekShows", error.message);
  return (await comediansOnly((data ?? []) as unknown as ShowRow[]));
}

export type TrackComedian = {
  id: string;
  name: string;
  slug: string;
  photo_url: string | null;
  country_name: string | null;
};

/**
 * Comedians to track (comedians only, Dina 2026-12-12): the ones with the
 * most upcoming shows first, then the newest profiles, with their home country.
 */
export async function getTrackComedians(limit: number): Promise<TrackComedian[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("profiles", "shows");
  const db = createPublicClient();
  if (!db) return [];
  const [comedians, shows] = await Promise.all([
    db
      .from("comedians")
      .select("id, name, slug, photo_url, created_at, countries(name)")
      .eq("status", "published")
      // Only the comedians the super admin put on the homepage (house icon in Admin > Comedians).
      .eq("on_homepage", true)
      .order("created_at", { ascending: false })
      .limit(80),
    db.from("v_upcoming_shows").select("comedian_ids").limit(500),
  ]);
  if (comedians.error) console.error("getTrackComedians", comedians.error.message);
  const counts = new Map<string, number>();
  for (const s of (shows.data ?? []) as { comedian_ids: string[] | null }[]) {
    for (const id of s.comedian_ids ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return (comedians.data ?? [])
    .map((c) => ({
      id: c.id as string,
      name: c.name as string,
      slug: c.slug as string,
      photo_url: (c.photo_url as string | null) ?? null,
      country_name: ((c.countries as unknown as { name: string } | null) ?? null)?.name ?? null,
      created_at: c.created_at as string,
      upcoming: counts.get(c.id as string) ?? 0,
    }))
    .sort((a, b) => b.upcoming - a.upcoming || Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, limit)
    .map(({ id, name, slug, photo_url, country_name }) => ({ id, name, slug, photo_url, country_name }));
}
