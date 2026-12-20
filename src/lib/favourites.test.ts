import { describe, expect, it } from "vitest";
import { favouriteTab, sortFavourites } from "./favourites";

describe("sortFavourites", () => {
  it("puts comedians with a show first, soonest first, then the rest A to Z", () => {
    const out = sortFavourites([
      { name: "Zed", next: null },
      { name: "Late", next: "2027-01-08T18:00:00+00:00" },
      { name: "Amr", next: null },
      { name: "Soon", next: "2026-12-25T18:00:00+00:00" },
    ]);
    expect(out.map((c) => c.name)).toEqual(["Soon", "Late", "Amr", "Zed"]);
  });

  it("does not change the list it was given", () => {
    const list = [
      { name: "B", next: null },
      { name: "A", next: null },
    ];
    sortFavourites(list);
    expect(list[0].name).toBe("B");
  });
});

describe("favouriteTab", () => {
  it("opens the tab named in the link, and Comedians for anything else", () => {
    expect(favouriteTab("groups")).toBe("groups");
    expect(favouriteTab(["venues"])).toBe("venues");
    expect(favouriteTab("shows")).toBe("comedians");
    expect(favouriteTab(undefined)).toBe("comedians");
  });
});
