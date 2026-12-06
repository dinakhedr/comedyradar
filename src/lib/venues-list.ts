import { byCountryName } from "./countries";

/** Public venues list (/venues): pure helpers so the order and filter can be tested. */

export type VenueListItem = {
  id: string;
  name: string;
  slug: string;
  area: string | null;
  logo_url: string | null;
  city: { name: string; slug: string };
  country_name: string;
  country_code: string;
  upcoming: number;
  /** False when the super admin took the venue off the homepage Venues section. */
  on_homepage?: boolean;
};

export type CityChip = { slug: string; name: string; count: number };

/** Venues with shows coming up first (most shows first), then A to Z. */
export function sortVenues(list: VenueListItem[]): VenueListItem[] {
  return [...list].sort(
    (a, b) => Number(b.upcoming > 0) - Number(a.upcoming > 0) || b.upcoming - a.upcoming || a.name.localeCompare(b.name),
  );
}

/** One chip per city that has venues, biggest first, then A to Z. */
export function cityChips(list: VenueListItem[]): CityChip[] {
  const by = new Map<string, CityChip>();
  for (const v of list) {
    const c = by.get(v.city.slug) ?? { slug: v.city.slug, name: v.city.name, count: 0 };
    c.count++;
    by.set(v.city.slug, c);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export type CountryOption = { code: string; name: string; count: number };

/** One entry per country that has venues: Egypt first, then A to Z (byCountryName). */
export function countryOptions(list: VenueListItem[]): CountryOption[] {
  const by = new Map<string, CountryOption>();
  for (const v of list) {
    const c = by.get(v.country_code) ?? { code: v.country_code, name: v.country_name, count: 0 };
    c.count++;
    by.set(v.country_code, c);
  }
  return [...by.values()].sort(byCountryName);
}

export type VenuesPick = { country: string; city: string };

/**
 * The country and city to show, from the address (?in=lb&city=beirut).
 * A known city sets its own country; unknown values fall back to all countries.
 * Country is an upper-case code ("" = all countries), city a slug ("" = all its cities).
 */
export function pickVenues(list: VenueListItem[], sp: { in?: unknown; city?: unknown }): VenuesPick {
  const one = (v: unknown) => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : "");
  const city = one(sp.city);
  const byCity = city ? list.find((v) => v.city.slug === city) : undefined;
  if (byCity) return { country: byCity.country_code, city };
  const code = one(sp.in).toUpperCase();
  return { country: list.some((v) => v.country_code === code) ? code : "", city: "" };
}

/** The venues for the pick: one city, one country, or all. */
export function filterVenues(list: VenueListItem[], pick: VenuesPick): VenueListItem[] {
  if (pick.city) return list.filter((v) => v.city.slug === pick.city);
  if (pick.country) return list.filter((v) => v.country_code === pick.country);
  return list;
}

/** The address for a pick (/venues, /venues?in=lb, /venues?in=lb&city=beirut). */
export function venuesHref(pick: Partial<VenuesPick>): string {
  const q = new URLSearchParams();
  if (pick.country) q.set("in", pick.country.toLowerCase());
  if (pick.country && pick.city) q.set("city", pick.city);
  const s = q.toString();
  return s ? `/venues?${s}` : "/venues";
}
