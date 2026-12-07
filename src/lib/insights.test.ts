import { describe, expect, it } from "vitest";
import { addDays, cairoToday, chartStart, SITE_START, change, clickRate, dayLabel, fillDays, parsePeriod, periodRange, sumDays } from "./insights";

describe("periods", () => {
  it("defaults to 30 days", () => {
    expect(parsePeriod(undefined)).toBe("30");
    expect(parsePeriod("nonsense")).toBe("30");
    expect(parsePeriod(["7"])).toBe("7");
    expect(parsePeriod("year")).toBe("year");
  });
  it("counts today in the period and compares with the days just before", () => {
    expect(periodRange("7", "2026-12-06")).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
      prevFrom: "2026-11-23",
      prevTo: "2026-11-29",
      length: 7,
    });
    const y = periodRange("year", "2026-03-01");
    expect(y.from).toBe("2026-01-01");
    expect(y.length).toBe(60);
    expect(y.prevTo).toBe("2025-12-31");
    expect(y.prevFrom).toBe("2025-11-02");
  });
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });
  it("uses the Cairo date", () => {
    expect(cairoToday(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });
});

describe("daily series", () => {
  it("fills missing days with zeros", () => {
    const rows = fillDays([{ day: "2026-12-02", views: 5, clicks: 1, people: 3, show_views: 4, shows: 1 }], "2026-12-01", "2026-12-03");
    expect(rows.map((r) => r.views)).toEqual([0, 5, 0]);
    expect(rows[1]).toMatchObject({ day: "2026-12-02", clicks: 1, people: 3, shows: 1 });
    expect(fillDays(null, "2026-12-01", "2026-12-01")).toHaveLength(1);
  });
  it("adds up totals and the click rate", () => {
    const t = sumDays(fillDays([{ day: "2026-12-01", views: 10, show_views: 8, clicks: 2 }, { day: "2026-12-02", views: 5, show_views: 2, clicks: 1, people: 4 }], "2026-12-01", "2026-12-02"));
    expect(t).toEqual({ views: 15, show_views: 10, clicks: 3, people: 4 });
    expect(clickRate(t)).toBe(30);
    expect(clickRate({ views: 1, show_views: 0, clicks: 0, people: 0 })).toBeNull();
  });
});

describe("change", () => {
  it("gives percent for counts and points for rates", () => {
    expect(change(118, 100)).toEqual({ value: 18, unit: "%" });
    expect(change(80, 100)).toEqual({ value: -20, unit: "%" });
    expect(change(5, 0)).toBeNull();
    expect(change(14, 15, "points")).toEqual({ value: -1, unit: "pt" });
    expect(change(null, 15, "points")).toBeNull();
  });
  it("labels days", () => {
    expect(dayLabel("2026-12-06")).toBe("6 Dec");
  });
});

import { niceMax } from "@/components/admin/insights/daily-chart";
describe("chart scale", () => {
  it("rounds the top of the axis just above the highest day", () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(210)).toBe(250);
    expect(niceMax(301)).toBe(400);
    expect(niceMax(1000)).toBe(1000);
  });
});

import { countryName, share } from "./insights";
describe("breakdown helpers", () => {
  it("names countries", () => {
    expect(countryName("EG")).toBe("Egypt");
    expect(countryName("SA")).toBe("Saudi Arabia");
    expect(countryName("")).toBe("Unknown");
  });
  it("gives whole-number shares", () => {
    expect(share(1, 3)).toBe("33");
    expect(share(1, 200)).toBe("<1");
    expect(share(0, 10)).toBe("0");
    expect(share(5, 0)).toBe("0");
  });
});

import { showRate } from "./insights";
describe("showRate", () => {
  it("is clicks per view, capped at 100", () => {
    expect(showRate({ views: 50, clicks: 11 })).toBe(22);
    expect(showRate({ views: 2, clicks: 5 })).toBe(100);
    expect(showRate({ views: 0, clicks: 3 })).toBeNull();
  });
});

import { isItemKind, itemHref, searchTerm } from "./insights";
describe("one item", () => {
  it("links to the item page with the period", () => {
    expect(itemHref("comedian", "badr-nour")).toBe("/admin/insights/comedian/badr-nour");
    expect(itemHref("show", "a b", "7")).toBe("/admin/insights/show/a%20b?period=7");
    expect(isItemKind("group")).toBe(true);
    expect(isItemKind("venue")).toBe(false);
  });
  it("cleans search text", () => {
    expect(searchTerm(" badr,%_(nour) ")).toBe("badr    nour");
  });
});

describe("chartStart", () => {
  it("never starts a chart before the site went public", () => {
    expect(chartStart("2026-11-08")).toBe(SITE_START);
    expect(chartStart("2026-12-01")).toBe("2026-12-01");
  });
});
