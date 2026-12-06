import { byCountryName } from "@/lib/countries";

/** Sort choices on admin Comedians / Groups. "Newest" and "oldest" go by when the profile was added. */
export const SORTS = [
  { value: "", label: "Name A–Z" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

export function parseSort(v: string): Sort {
  return SORTS.some((s) => s.value === v) ? (v as Sort) : "";
}

type Row = { name: string; created_at: string; country_code?: string | null; country_name?: string | null };

/** A copy of the rows in the chosen order; name ties break A to Z. */
export function sortProfiles<T extends Row>(rows: T[], sort: Sort): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  const time = (r: T) => Date.parse(r.created_at) || 0;
  if (sort === "newest") return [...rows].sort((a, b) => time(b) - time(a) || byName(a, b));
  if (sort === "oldest") return [...rows].sort((a, b) => time(a) - time(b) || byName(a, b));
  return [...rows].sort(byName);
}

/** The countries the rows come from, Egypt first then A to Z, for the Country menu. */
export function countriesOfRows(rows: Row[]): { code: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const r of rows) if (r.country_code && r.country_name) seen.set(r.country_code, r.country_name);
  return [...seen].map(([code, name]) => ({ code, name })).sort(byCountryName);
}

/** The country picked in the address (?country=eg), or "none" for profiles with no country. */
export function parseCountryFilter(v: string): string {
  if (v === "none") return v;
  return /^[a-zA-Z]{2}$/.test(v) ? v.toUpperCase() : "";
}

export function matchesCountry(r: Row, country: string): boolean {
  if (!country) return true;
  if (country === "none") return !r.country_code;
  return r.country_code === country;
}

/** Only real https links open from the admin list. */
export function safeInstagram(url: string | null | undefined): string | null {
  return url && /^https:\/\/(www\.)?instagram\.com\//i.test(url) ? url : null;
}
