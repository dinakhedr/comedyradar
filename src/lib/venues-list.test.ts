import { describe, expect, it } from "vitest";
import { cityChips, countryOptions, filterVenues, pickVenues, sortVenues, venuesHref, type VenueListItem } from "./venues-list";

const v = (name: string, city: string, upcoming: number, country = "EG", countryName = "Egypt"): VenueListItem => ({
  id: name,
  name,
  slug: name.toLowerCase(),
  area: null,
  logo_url: null,
  city: { name: city, slug: city.toLowerCase() },
  country_name: countryName,
  country_code: country,
  upcoming,
});

const list = [v("Zawya", "Cairo", 0), v("Arkan", "Giza", 3), v("Room", "Cairo", 2), v("Bayt", "Cairo", 0), v("Jazz", "Cairo", 3)];

describe("venues list", () => {
  it("puts venues with shows first, most shows first, then A to Z", () => {
    expect(sortVenues(list).map((x) => x.name)).toEqual(["Arkan", "Jazz", "Room", "Bayt", "Zawya"]);
  });
  it("makes one chip per city, biggest first", () => {
    expect(cityChips(list)).toEqual([
      { slug: "cairo", name: "Cairo", count: 4 },
      { slug: "giza", name: "Giza", count: 1 },
    ]);
  });
  const world = [...list, v("Cellar", "Beirut", 1, "LB", "Lebanon"), v("Salmiya", "Kuwait City", 0, "KW", "Kuwait"), v("Saida Hall", "Saida", 0, "LB", "Lebanon")];

  it("lists countries with counts, Egypt first then A to Z", () => {
    expect(countryOptions(world)).toEqual([
      { code: "EG", name: "Egypt", count: 5 },
      { code: "KW", name: "Kuwait", count: 1 },
      { code: "LB", name: "Lebanon", count: 2 },
    ]);
  });
  it("opens on all countries, and ignores unknown values", () => {
    expect(pickVenues(world, {})).toEqual({ country: "", city: "" });
    expect(pickVenues(world, { in: "fr" })).toEqual({ country: "", city: "" });
    expect(pickVenues(world, { city: "nowhere" })).toEqual({ country: "", city: "" });
  });
  it("reads the country, and a city sets its own country", () => {
    expect(pickVenues(world, { in: "lb" })).toEqual({ country: "LB", city: "" });
    expect(pickVenues(world, { city: "beirut" })).toEqual({ country: "LB", city: "beirut" });
    expect(pickVenues(world, { in: "eg", city: "beirut" })).toEqual({ country: "LB", city: "beirut" });
  });
  it("filters by city, by country, or not at all", () => {
    expect(filterVenues(world, { country: "EG", city: "giza" }).map((x) => x.name)).toEqual(["Arkan"]);
    expect(filterVenues(world, { country: "LB", city: "" }).map((x) => x.name)).toEqual(["Cellar", "Saida Hall"]);
    expect(filterVenues(world, { country: "", city: "" })).toHaveLength(8);
  });
  it("builds the address", () => {
    expect(venuesHref({})).toBe("/venues");
    expect(venuesHref({ country: "LB" })).toBe("/venues?in=lb");
    expect(venuesHref({ country: "LB", city: "beirut" })).toBe("/venues?in=lb&city=beirut");
  });
});
