import { describe, expect, it } from "vitest";
import { countriesOfRows, matchesCountry, parseCountryFilter, parseSort, safeInstagram, sortProfiles } from "./admin-profiles-list";

const rows = [
  { name: "Badr", created_at: "2026-11-02T10:00:00Z", country_code: "LB", country_name: "Lebanon" },
  { name: "Amr", created_at: "2026-11-05T10:00:00Z", country_code: "EG", country_name: "Egypt" },
  { name: "Carla", created_at: "2026-11-01T10:00:00Z", country_code: null, country_name: null },
  { name: "Ali", created_at: "2026-11-02T10:00:00Z", country_code: "AE", country_name: "United Arab Emirates" },
];

describe("admin profiles list", () => {
  it("sorts by name, newest and oldest", () => {
    expect(sortProfiles(rows, "").map((r) => r.name)).toEqual(["Ali", "Amr", "Badr", "Carla"]);
    expect(sortProfiles(rows, "newest").map((r) => r.name)).toEqual(["Amr", "Ali", "Badr", "Carla"]);
    expect(sortProfiles(rows, "oldest").map((r) => r.name)).toEqual(["Carla", "Ali", "Badr", "Amr"]);
  });
  it("reads only known sorts", () => {
    expect(parseSort("newest")).toBe("newest");
    expect(parseSort("drop table")).toBe("");
  });
  it("lists countries Egypt first then A to Z", () => {
    expect(countriesOfRows(rows).map((c) => c.code)).toEqual(["EG", "LB", "AE"]);
  });
  it("filters by country or no country", () => {
    expect(parseCountryFilter("eg")).toBe("EG");
    expect(parseCountryFilter("egypt")).toBe("");
    expect(rows.filter((r) => matchesCountry(r, "EG")).map((r) => r.name)).toEqual(["Amr"]);
    expect(rows.filter((r) => matchesCountry(r, "none")).map((r) => r.name)).toEqual(["Carla"]);
    expect(rows.filter((r) => matchesCountry(r, ""))).toHaveLength(4);
  });
  it("keeps only Instagram https links", () => {
    expect(safeInstagram("https://instagram.com/badr")).toBe("https://instagram.com/badr");
    expect(safeInstagram("https://www.instagram.com/badr")).toBe("https://www.instagram.com/badr");
    expect(safeInstagram("javascript:alert(1)")).toBeNull();
    expect(safeInstagram(null)).toBeNull();
  });
});
