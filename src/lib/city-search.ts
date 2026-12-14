/** Searching cities by name for the City picker in show and tour forms. */
import { normalizeName } from "./performer-search";

/**
 * Cities grouped by country, keeping the order they come in (Egypt first, then
 * A-Z). A typed text keeps cities whose name contains it; typing a country's
 * name keeps all of that country's cities. Countries left empty are dropped.
 */
export function filterCityGroups<T extends { name: string }>(groups: [string, T[]][], query: string): [string, T[]][] {
  const q = normalizeName(query);
  if (!q) return groups;
  const out: [string, T[]][] = [];
  for (const [country, cities] of groups) {
    const list = normalizeName(country).includes(q) ? cities : cities.filter((c) => normalizeName(c.name).includes(q));
    if (list.length) out.push([country, list]);
  }
  return out;
}
