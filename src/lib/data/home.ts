import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { MAX_SPOTLIGHT_SLIDES } from "@/lib/admin-spotlight";
import { homeWindow, type HomeWhen } from "@/lib/home-filters";
import { buildSpotlight, type SpotlightSlide } from "@/lib/spotlight";
import type { City, ShowRow, TourRow, TrackItem } from "./types";
import { PAGE_CACHE } from "@/lib/page-cache-life";
import { comediansOnly } from "./group-names";

// Public data refreshes every hour (Dina, 2026-12-16: was 10 minutes, raised to cut
// Vercel CPU). Admin saves clear the cache at once (updateTag), so edits still show
// straight away. Pages that show the time also end at Cairo midnight (page-clock.ts).
export const LISTING_CACHE = PAGE_CACHE;

export const SHOW_COLUMNS =
  "id, slug, title, starts_at, status, zone, display_signal, ticket_url, poster_url, tour_id, " +
  "city_name, city_slug, country_code, venue_name, venue_slug, headliner_type, headliner_name, headliner_slug, " +
  "headliner_photo_url, headliner_is_club, headliner_is_organiser, comedian_ids, group_ids, performer_count, lineup_names, free_entry, equal_lineup, " +
  "booking_phone, booking_whatsapp, booking_calls, poster_tall_url";

export type HomeSettings = {
  spotlightSlides: number;
  spotlightAutoadvanceSeconds: number;
  comingUpCount: number;
  trackCount: number;
  toursCount: number;
  venuesCount: number;
  /** Homepage v3: seconds for one sweep of Coming up this week (10 to 90). */
  comingUpScanSeconds: number;
  /** Homepage v3: seconds the lock stays on each comedian in Comedians to track (1 to 5, one decimal). */
  trackLockSeconds: number;
  /** Homepage v3: seconds the Venues dial stays on each venue (2 to 10, one decimal). */
  venueDialSeconds: number;
  defaultCity: string;
};

const DEFAULT_SETTINGS: HomeSettings = {
  spotlightSlides: 5,
  spotlightAutoadvanceSeconds: 6,
  comingUpCount: 8,
  trackCount: 6,
  toursCount: 4,
  venuesCount: 6,
  comingUpScanSeconds: 24,
  trackLockSeconds: 1.9,
  venueDialSeconds: 3.5,
  defaultCity: "cairo",
};

export async function getHomeSettings(): Promise<HomeSettings> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("site-settings");
  const db = createPublicClient();
  if (!db) return DEFAULT_SETTINGS;
  const { data } = await db.from("site_settings").select("key, value");
  const map = new Map((data ?? []).map((r) => [r.key as string, r.value as unknown]));
  const num = (k: string, d: number) => {
    const v = Number(map.get(k));
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return {
    spotlightSlides: Math.min(num("spotlight_slides", 5), MAX_SPOTLIGHT_SLIDES),
    spotlightAutoadvanceSeconds: num("spotlight_autoadvance_s", 6),
    comingUpCount: num("coming_up_count", 8),
    trackCount: num("track_count", 6),
    toursCount: num("tours_count", 4),
    venuesCount: num("venues_count", 6),
    comingUpScanSeconds: Math.min(Math.max(num("coming_up_scan_s", 24), 10), 90),
    trackLockSeconds: Math.min(Math.max(num("track_lock_s", 1.9), 1), 5),
    venueDialSeconds: Math.min(Math.max(num("venue_dial_s", 3.5), 2), 10),
    defaultCity: typeof map.get("default_city") === "string" ? (map.get("default_city") as string) : "cairo",
  };
}

export async function getCities(): Promise<City[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("cities");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db
    .from("cities")
    .select("id, name, slug, countries!inner(code, name, is_market)")
    .order("name");
  return (data ?? []).map((c) => {
    const country = c.countries as unknown as { code: string; name: string };
    return { id: c.id, name: c.name, slug: c.slug, country_code: country.code, country_name: country.name };
  });
}

/**
 * Coming up: the next N published shows for the hero filters, soonest first.
 * "past" (the Past shows pill, Dina 2026-12-09): the last N shows, newest first.
 */
export async function getComingUp(when: HomeWhen, city: string | null, limit: number, country: string | null = null): Promise<ShowRow[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  if (!db) return [];
  if (when === "past") {
    let past = db
      .from("v_public_shows")
      .select(SHOW_COLUMNS)
      .lt("starts_at", new Date().toISOString())
      .eq("on_homepage", true);
    if (city) past = past.eq("city_slug", city);
    else if (country) past = past.eq("country_code", country);
    const { data, error } = await past.order("starts_at", { ascending: false }).limit(limit);
    if (error) console.error("getComingUp past", error.message);
    return (await comediansOnly((data ?? []) as unknown as ShowRow[]));
  }
  // No chip picked: the next shows whatever their date (no "this month" limit).
  const { from, to } = homeWindow(when, new Date());
  let q = db
    .from("v_upcoming_shows")
    .select(SHOW_COLUMNS)
    .gte("starts_at", from.toISOString())
    // Only shows left on the homepage (house icon in Admin > Shows and tours).
    .eq("on_homepage", true);
  if (to) q = q.lt("starts_at", to.toISOString());
  if (city) q = q.eq("city_slug", city);
  else if (country) q = q.eq("country_code", country);
  const { data, error } = await q.order("starts_at").limit(limit);
  if (error) console.error("getComingUp", error.message);
  return (await comediansOnly((data ?? []) as unknown as ShowRow[]));
}

/** Spotlight slides: active placements, then the fallback (section 9). */
export async function getSpotlight(slots: number): Promise<SpotlightSlide<ShowRow>[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "spotlight");
  const db = createPublicClient();
  if (!db) return [];
  // Only the shows picked in Admin > Spotlight. No automatic fill.
  const placements = await db.from("v_spotlight").select(`priority, is_paid, ${SHOW_COLUMNS}`).limit(slots);
  if (placements.error) console.error("getSpotlight", placements.error.message);
  return buildSpotlight({
    placements: await comediansOnly((placements.data ?? []) as unknown as (ShowRow & { priority: number })[]),
    slots,
  });
}

/**
 * On tour: tours with at least one upcoming show, by next show date. The view
 * already leaves out a tour once all its dates are past. Only tours switched on
 * with the house icon in Admin > Shows and tours > Tours count (Dina, 2026-12-12).
 */
export async function getActiveTours(limit = 4): Promise<TourRow[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("tours");
  const db = createPublicClient();
  if (!db) return [];
  const cols =
    "id, slug, name, poster_url, owner_type, owner_name, owner_slug, owner_photo_url, owner_is_club, owner_is_organiser, first_show_at, " +
    "last_show_at, next_show_at, show_count, country_count, cities, next_city_name";
  const first = await db.from("v_tours").select(cols).eq("on_homepage", true).order("next_show_at").limit(limit);
  let { data, error } = first;
  // A database without the flag yet: every tour counts as on.
  if (error && /on_homepage/.test(error.message)) {
    ({ data, error } = await db.from("v_tours").select(cols).order("next_show_at").limit(limit));
  }
  if (error) console.error("getActiveTours", error.message);
  const tours = (data ?? []) as unknown as TourRow[];
  // On tour tiles show the vertical poster (Dina, 2026-12-20). v_tours folds the two
  // posters into one, so the vertical one is read from the tours table itself.
  if (tours.length > 0) {
    const tall = await db.from("tours").select("id, poster_tall_url").in("id", tours.map((t) => t.id));
    if (tall.error) console.error("getActiveTours poster_tall_url", tall.error.message);
    const byId = new Map(((tall.data ?? []) as { id: string; poster_tall_url: string | null }[]).map((r) => [r.id, r.poster_tall_url]));
    for (const t of tours) t.poster_tall_url = byId.get(t.id) ?? null;
  }
  return tours;
}

/**
 * On tour radar: upcoming shows per country ("EG" included), for the number inside each
 * country's dot (Dina, 2026-12-18: every upcoming show in the country, not only the tours).
 */
export async function getUpcomingCountsByCountry(): Promise<{ counts: Record<string, number>; cities: Record<string, string[]> }> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  const counts: Record<string, number> = {};
  const cities: Record<string, string[]> = {};
  if (!db) return { counts, cities };
  // Pages of 1,000 rows (the API's cap), up to 10,000 shows. The cities place each
  // country's dot on the radar (Dina, 2026-12-18: every country with a show is listed).
  for (let from = 0; from < 10000; from += 1000) {
    const { data, error } = await db.from("v_upcoming_shows").select("country_code, city_name").order("starts_at").range(from, from + 999);
    if (error) {
      console.error("getUpcomingCountsByCountry", error.message);
      break;
    }
    for (const r of (data ?? []) as { country_code: string | null; city_name: string | null }[]) {
      const cc = (r.country_code ?? "").toUpperCase();
      if (!cc) continue;
      counts[cc] = (counts[cc] ?? 0) + 1;
      const name = (r.city_name ?? "").trim();
      if (name && !(cities[cc] ??= []).includes(name)) cities[cc].push(name);
    }
    if (!data || data.length < 1000) break;
  }
  return { counts, cities };
}

/**
 * Comedians to track: a mix of comedians and groups, the ones with the most
 * upcoming shows first, then the newest profiles.
 */
export async function getTrackItems(limit: number): Promise<TrackItem[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("profiles", "shows");
  const db = createPublicClient();
  if (!db) return [];

  const [comedians, groups, shows, tours] = await Promise.all([
    db.from("comedians").select("id, name, slug, photo_url, created_at").eq("status", "published")
      .order("created_at", { ascending: false }).limit(60),
    db.from("comedy_groups").select("id, name, slug, photo_url, created_at, is_club, is_organiser, group_members(comedian_id, left_on, link_status)")
      .eq("status", "published").order("created_at", { ascending: false }).limit(30),
    db.from("v_upcoming_shows").select("comedian_ids, group_ids").limit(500),
    db.from("v_tours").select("owner_type, owner_id").limit(100),
  ]);

  const counts = new Map<string, number>();
  for (const s of (shows.data ?? []) as { comedian_ids: string[]; group_ids: string[] }[]) {
    for (const id of [...(s.comedian_ids ?? []), ...(s.group_ids ?? [])]) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const touring = new Set(((tours.data ?? []) as { owner_id: string }[]).map((t) => t.owner_id));

  const items: TrackItem[] = [
    ...(comedians.data ?? []).map((c) => ({
      kind: "comedian" as const,
      id: c.id,
      name: c.name,
      slug: c.slug,
      photo_url: c.photo_url,
      member_count: 0,
      is_club: false,
      upcoming_count: counts.get(c.id) ?? 0,
      on_tour: touring.has(c.id),
      created_at: c.created_at,
    })),
    ...(groups.data ?? []).map((g) => {
      const members = (g.group_members ?? []) as { left_on: string | null; link_status: string }[];
      return {
        kind: "group" as const,
        id: g.id,
        name: g.name,
        slug: g.slug,
        photo_url: g.photo_url,
        member_count: members.filter((m) => !m.left_on && m.link_status === "accepted").length,
        is_club: g.is_club === true,
        is_organiser: g.is_organiser === true,
        upcoming_count: counts.get(g.id) ?? 0,
        on_tour: touring.has(g.id),
        created_at: g.created_at,
      };
    }),
  ];

  return items
    .sort((a, b) => b.upcoming_count - a.upcoming_count || Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, limit);
}

/**
 * Featured on What's on (Dina, 2026-12-20): upcoming published shows switched on with
 * the sparkle icon in Admin > Shows and tours, soonest first. None switched on: none.
 * Every picked show is listed, with no limit (Dina, 2026-12-31).
 */
export async function getWhatsOnFeatured(): Promise<ShowRow[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  if (!db) return [];
  const picked = await db
    .from("shows")
    .select("id")
    .eq("on_whats_on", true)
    .in("status", ["published", "sold_out"])
    .gte("starts_at", new Date().toISOString())
    .order("starts_at");
  if (picked.error) {
    console.error("getWhatsOnFeatured", picked.error.message);
    return [];
  }
  const ids = ((picked.data ?? []) as { id: string }[]).map((r) => r.id);
  // The ids travel in the web address, so a long list is read 100 at a time (already in date order).
  const groups = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100));
  const parts = await Promise.all(
    groups.map(async (group) => {
      const { data, error } = await db.from("v_upcoming_shows").select(SHOW_COLUMNS).in("id", group).order("starts_at");
      if (error) console.error("getWhatsOnFeatured shows", error.message);
      return (data ?? []) as unknown as ShowRow[];
    }),
  );
  return await comediansOnly(parts.flat());
}
