import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE, SHOW_COLUMNS } from "./home";
import type { ShowRow } from "./types";
import { comediansOnly } from "./group-names";

export type VenueDetail = {
  id: string;
  name: string;
  name_ar: string | null;
  slug: string;
  address: string | null;
  area: string | null;
  logo_url: string | null;
  map_url: string | null;
  website: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  city: { name: string; slug: string; country_name: string; country_code: string };
  shows: ShowRow[];
};

type Raw = Omit<VenueDetail, "city" | "shows"> & {
  cities: { name: string; slug: string; countries: { name: string; code: string } };
};

/** One published venue with its upcoming shows (past shows: getPastShows). */
export async function getVenue(slug: string): Promise<VenueDetail | null> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "cities", `venue:${slug}`);
  const db = createPublicClient();
  if (!db) return null;
  const { data, error } = await db
    .from("venues")
    .select(
      "id, name, name_ar, slug, address, area, logo_url, map_url, website, instagram_url, facebook_url, cities!inner(name, slug, countries!inner(name, code))",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) console.error("getVenue", error.message);
  if (!data) return null;
  const { cities, ...v } = data as unknown as Raw;

  // Past shows are read separately (getPastShows, Dina 2026-12-09).
  const upcoming = await db.from("v_upcoming_shows").select(SHOW_COLUMNS).eq("venue_slug", slug).order("starts_at").limit(60);
  if (upcoming.error) console.error("getVenue shows", upcoming.error.message);
  return {
    ...v,
    city: { name: cities.name, slug: cities.slug, country_name: cities.countries.name, country_code: cities.countries.code },
    shows: (await comediansOnly((upcoming.data ?? []) as unknown as ShowRow[])),
  };
}

/** The venue's current address when `slug` is an old one (the venue was renamed). */
export async function getRenamedVenueSlug(slug: string): Promise<string | null> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "cities", `venue:${slug}`);
  const db = createPublicClient();
  if (!db) return null;
  const { data, error } = await db
    .from("venue_old_slugs")
    .select("venues!inner(slug, status)")
    .eq("slug", slug)
    .eq("venues.status", "published")
    .maybeSingle();
  if (error) console.error("getRenamedVenueSlug", error.message);
  const v = (data as unknown as { venues: { slug: string } } | null)?.venues;
  return v && v.slug !== slug ? v.slug : null;
}
