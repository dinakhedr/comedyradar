import { describe, expect, it } from "vitest";
import { DEFAULT_CITY_COLUMN, footerCityColumn, type FooterCity } from "./footer-cities";

const c = (slug: string, country_code: string, region: string, shows: number): FooterCity => ({
  name: slug[0].toUpperCase() + slug.slice(1),
  slug,
  country_code,
  region,
  shows,
});

const ALL = [
  c("cairo", "EG", "Egypt", 20),
  c("giza", "EG", "Egypt", 8),
  c("alexandria", "EG", "Egypt", 3),
  c("mansoura", "EG", "Egypt", 0),
  c("dubai", "AE", "Gulf", 5),
  c("doha", "QA", "Gulf", 2),
  c("riyadh", "SA", "Gulf", 4),
  c("amman", "JO", "Levant", 1),
  c("berlin", "DE", "Europe", 2),
  c("frankfurt", "DE", "Europe", 1),
  c("paris", "FR", "Europe", 3),
];

const slugs = (col: { links: { href: string }[] }) => col.links.map((l) => l.href.replace("/shows/city/", ""));

describe("footer city column", () => {
  it("lists Egypt's cities, busiest first, when no city is given", () => {
    const col = footerCityColumn(ALL, null);
    expect(col.title).toBe("Comedy by city");
    expect(slugs(col)).toEqual(["cairo", "giza", "alexandria", "mansoura"]);
  });

  it("lists neighbours: same country first, then the same region", () => {
    expect(slugs(footerCityColumn(ALL, "cairo"))).toEqual(["giza", "alexandria", "mansoura"]);
    expect(slugs(footerCityColumn(ALL, "dubai"))).toEqual(["riyadh", "doha"]);
    expect(slugs(footerCityColumn(ALL, "berlin"))).toEqual(["frankfurt", "paris"]);
    expect(footerCityColumn(ALL, "berlin").title).toBe("Comedy near Berlin");
  });

  it("lists neighbours without upcoming shows too (Levant)", () => {
    const levant = [...ALL, c("beirut", "LB", "Levant", 0), c("damascus", "SY", "Levant", 0)];
    expect(slugs(footerCityColumn(levant, "amman"))).toEqual(["beirut", "damascus"]);
  });

  it("falls back to Egypt when a city has no neighbours at all", () => {
    const col = footerCityColumn(ALL, "amman");
    expect(col.title).toBe("Comedy by city");
    expect(slugs(col)).toEqual(["cairo", "giza", "alexandria", "mansoura"]);
  });

  it("keeps the fixed list when nothing has upcoming shows", () => {
    expect(footerCityColumn([], null)).toEqual(DEFAULT_CITY_COLUMN);
  });

  it("stops at the limit", () => {
    expect(footerCityColumn(ALL, "cairo", 1).links).toHaveLength(1);
  });
});
