import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { FooterCity } from "@/lib/footer-cities";
import { LISTING_CACHE } from "./home";

/** Every city with its region and number of upcoming shows, for the footer's city links. */
export async function getFooterCities(): Promise<FooterCity[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "cities");
  const db = createPublicClient();
  if (!db) return [];
  const [cities, upcoming] = await Promise.all([
    db.from("cities").select("name, slug, countries!inner(code, region)"),
    db.from("v_upcoming_shows").select("city_slug, country_code").limit(2000),
  ]);
  if (cities.error) console.error("getFooterCities", cities.error.message);
  const counts = new Map<string, number>();
  for (const s of (upcoming.data ?? []) as { city_slug: string; country_code: string }[]) {
    const key = `${s.country_code}/${s.city_slug}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return (cities.data ?? []).map((c) => {
    const country = c.countries as unknown as { code: string; region: string | null };
    return {
      name: c.name,
      slug: c.slug,
      country_code: country.code,
      region: country.region,
      shows: counts.get(`${country.code}/${c.slug}`) ?? 0,
    };
  });
}
