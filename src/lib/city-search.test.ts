import { describe, expect, it } from "vitest";
import { filterCityGroups } from "./city-search";

const groups: [string, { name: string }[]][] = [
  ["Egypt", [{ name: "Alexandria" }, { name: "Cairo" }, { name: "El Gouna" }, { name: "Giza" }]],
  ["France", [{ name: "Paris" }]],
  ["Germany", [{ name: "Berlin" }]],
];
const names = (g: [string, { name: string }[]][]) => g.map(([c, l]) => [c, l.map((x) => x.name)]);

describe("filterCityGroups", () => {
  it("keeps everything for an empty search", () => {
    expect(filterCityGroups(groups, " ")).toBe(groups);
  });
  it("keeps cities containing the text, in their country, in order", () => {
    expect(names(filterCityGroups(groups, "ai"))).toEqual([["Egypt", ["Cairo"]]]);
    expect(names(filterCityGroups(groups, "r"))).toEqual([
      ["Egypt", ["Alexandria", "Cairo"]],
      ["France", ["Paris"]],
      ["Germany", ["Berlin"]],
    ]);
  });
  it("ignores case, accents and extra spaces", () => {
    expect(names(filterCityGroups(groups, "  el   GOÚNA "))).toEqual([["Egypt", ["El Gouna"]]]);
  });
  it("typing a country name shows all its cities", () => {
    expect(names(filterCityGroups(groups, "germ"))).toEqual([["Germany", ["Berlin"]]]);
  });
  it("returns nothing when no city matches", () => {
    expect(filterCityGroups(groups, "tokyo")).toEqual([]);
  });
});
