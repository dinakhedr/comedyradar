/**
 * Footer "Comedy by city" column (SEO task, Dina 2026-12-18): links to city pages that
 * have upcoming shows. On a page tied to a city, it lists that city's neighbours: same
 * country first, then the same region (Egypt, Gulf, Levant, Europe ...), busiest first.
 * Cities with no upcoming shows still count (Dina, 2026-12-18: Dubai should list Abu Dhabi
 * and Kuwait; the Levant lists Syria, Lebanon and Jordan), after those with shows.
 * Pure functions only, so they can be tested.
 */

export type FooterCity = {
  name: string;
  slug: string;
  country_code: string;
  /** The country's region in the database: "Egypt", "Gulf", "Levant", "Europe" ... */
  region: string | null;
  /** Upcoming shows in the city. */
  shows: number;
};

export type FooterCityColumn = { title: string; links: { href: string; label: string }[] };

export const FOOTER_CITY_LIMIT = 6;

/** Shown while the list loads and when no city has upcoming shows. */
export const DEFAULT_CITY_COLUMN: FooterCityColumn = {
  title: "Comedy by city",
  links: [
    { href: "/shows/city/cairo", label: "Comedy in Cairo" },
    { href: "/shows/city/giza", label: "Comedy in Giza" },
    { href: "/shows/city/alexandria", label: "Comedy in Alexandria" },
  ],
};

const HOME_COUNTRY = "EG";

function toLinks(cities: FooterCity[]) {
  return cities.map((c) => ({ href: `/shows/city/${c.slug}`, label: `Comedy in ${c.name}` }));
}

const busiest = (a: FooterCity, b: FooterCity) => b.shows - a.shows || a.name.localeCompare(b.name);

/** The cities to link from the footer: neighbours of `citySlug`, or Egypt's busiest cities. */
export function footerCityColumn(
  all: FooterCity[],
  citySlug: string | null | undefined,
  limit = FOOTER_CITY_LIMIT,
): FooterCityColumn {
  const here = citySlug ? all.find((c) => c.slug === citySlug) : undefined;

  if (here) {
    const sameCountry = all.filter((c) => c.slug !== here.slug && c.country_code === here.country_code).sort(busiest);
    const sameRegion = here.region
      ? all.filter((c) => c.country_code !== here.country_code && c.region === here.region).sort(busiest)
      : [];
    const near = [...sameCountry, ...sameRegion].slice(0, limit);
    if (near.length > 0) return { title: `Comedy near ${here.name}`, links: toLinks(near) };
  }

  const home = all.filter((c) => c.country_code === HOME_COUNTRY && c.slug !== here?.slug).sort(busiest).slice(0, limit);
  return home.length > 0 ? { title: "Comedy by city", links: toLinks(home) } : DEFAULT_CITY_COLUMN;
}
