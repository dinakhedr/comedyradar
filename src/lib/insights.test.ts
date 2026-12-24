import { describe, expect, it } from "vitest";
import { calendarRange, addDays, cairoToday, chartStart, SITE_START, change, clickRate, DATA_START, dayLabel, fillDays, parsePeriod, periodHref, periodLabel, periodRange, sumDays, weekStart } from "./insights";

describe("periods", () => {
  const today = "2026-12-09"; // a Wednesday
  it("defaults to All time, also for old 7/30/90-day links", () => {
    expect(parsePeriod({}, today)).toEqual({ key: "all" });
    expect(parsePeriod({ period: "30" }, today)).toEqual({ key: "all" });
    expect(parsePeriod({ period: ["week"] }, today)).toEqual({ key: "week" });
    expect(parsePeriod({ period: "year" }, today)).toEqual({ key: "year" });
  });
  it("reads picked dates: swapped when reversed, never after today, bad days ignored", () => {
    expect(parsePeriod({ period: "custom", from: "2026-12-01", to: "2026-12-05" }, today)).toEqual({ key: "custom", from: "2026-12-01", to: "2026-12-05" });
    expect(parsePeriod({ period: "custom", from: "2026-12-05", to: "2026-12-01" }, today)).toEqual({ key: "custom", from: "2026-12-01", to: "2026-12-05" });
    expect(parsePeriod({ period: "custom", from: "2026-12-01", to: "2027-01-05" }, today)).toEqual({ key: "custom", from: "2026-12-01", to: today });
    expect(parsePeriod({ period: "custom", from: "2026-02-30", to: "2026-12-05" }, today)).toEqual({ key: "all" });
    expect(parsePeriod({ period: "custom", from: "2026-12-01" }, today)).toEqual({ key: "all" });
  });
  it("starts weeks on Saturday", () => {
    expect(weekStart("2026-12-09")).toBe("2026-12-05");
    expect(weekStart("2026-12-05")).toBe("2026-12-05");
    expect(weekStart("2026-12-11")).toBe("2026-12-05");
    expect(weekStart("2026-12-12")).toBe("2026-12-12");
  });
  it("turns each choice into days, with the same number of days before it", () => {
    expect(periodRange({ key: "week" }, today)).toEqual({
      from: "2026-12-05",
      to: today,
      prevFrom: "2026-11-30",
      prevTo: "2026-12-04",
      length: 5,
      compare: true,
    });
    expect(periodRange({ key: "month" }, today).from).toBe("2026-12-01");
    const y = periodRange({ key: "year" }, "2026-03-01");
    expect(y.from).toBe("2026-01-01");
    expect(y.length).toBe(60);
    expect(y.prevTo).toBe("2025-12-31");
    expect(y.prevFrom).toBe("2025-11-02");
    const all = periodRange({ key: "all" }, today);
    expect(all.from).toBe(DATA_START);
    expect(all.compare).toBe(false);
    expect(periodRange({ key: "custom", from: "2026-12-01", to: "2026-12-03" }, today)).toMatchObject({ from: "2026-12-01", to: "2026-12-03", length: 3 });
  });
  it("keeps the period in links", () => {
    expect(periodHref("/admin", { key: "all" })).toBe("/admin");
    expect(periodHref("/admin/insights", { key: "month" }, {}, "ticket-sites")).toBe("/admin/insights?period=month#ticket-sites");
    expect(periodHref("/admin/insights", { key: "custom", from: "2026-12-01", to: "2026-12-03" }, { ga: "all" })).toBe(
      "/admin/insights?period=custom&from=2026-12-01&to=2026-12-03&ga=all",
    );
    expect(periodLabel({ key: "all" }, { from: DATA_START, to: today })).toBe("All time (since 26 Nov)");
    expect(periodLabel({ key: "week" }, { from: "2026-12-05", to: today })).toBe("This week (5 Dec – 9 Dec)");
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
    expect(itemHref("show", "a b", { key: "week" })).toBe("/admin/insights/show/a%20b?period=week");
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

describe("calendarRange", () => {
  it("covers the whole week, month and year, not only up to today", () => {
    expect(calendarRange({ key: "week" }, "2026-12-24")).toEqual({ from: "2026-12-19", to: "2026-12-25" });
    expect(calendarRange({ key: "month" }, "2026-12-24")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(calendarRange({ key: "month" }, "2027-02-10")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(calendarRange({ key: "year" }, "2026-12-24")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });
  it("keeps picked dates and has no limits for All time", () => {
    expect(calendarRange({ key: "custom", from: "2026-12-02", to: "2026-12-05" }, "2026-12-24")).toEqual({ from: "2026-12-02", to: "2026-12-05" });
    expect(calendarRange({ key: "all" }, "2026-12-24")).toBeNull();
  });
});
