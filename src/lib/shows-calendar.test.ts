import { describe, expect, it } from "vitest";
import { parseShowsFilters } from "./shows-filters";
import {
  addMonths,
  calendarHref,
  calendarHrefFromList,
  calendarToShowsFilters,
  dayHeading,
  groupByDay,
  inWhen,
  listHrefFromCalendar,
  monthWeeks,
  parseCalendarFilters,
  pickDay,
  addDays,
  dayMover,
  firstMonth,
  monthOfDay,
  shortTime,
} from "./shows-calendar";

// 8 Dec 2026, 9 PM in Cairo (UTC+2).
const now = new Date("2026-12-08T19:00:00Z");

describe("parseCalendarFilters", () => {
  it("opens on this month and Egypt, like the List view (Dina, 2026-12-12)", () => {
    const f = parseCalendarFilters({}, now);
    expect(f.month).toEqual({ y: 2026, m: 12 });
    expect(f.country).toBe("EG");
    expect(f.day).toBeNull();
  });
  it("reads a country, a month and a day; ?in=all means all countries", () => {
    const f = parseCalendarFilters({ in: "eg", month: "2027-01", day: "2027-01-15" }, now);
    expect(f.country).toBe("EG");
    expect(f.month).toEqual({ y: 2027, m: 1 });
    expect(f.day).toBe("2027-01-15");
    expect(parseCalendarFilters({ in: "all" }, now).country).toBeNull();
  });
  it("reads every List view filter", () => {
    const f = parseCalendarFilters({ q: "momo", zone: "local", soldout: "hide", when: "weekend", sort: "new", page: "3", past: "1" }, now);
    expect(f).toMatchObject({ q: "momo", zone: "local", hideSoldOut: true, when: "weekend", sort: "date", page: 1, past: false });
  });
  it("opens on the first month of the When filter", () => {
    expect(parseCalendarFilters({ when: "next" }, now).month).toEqual({ y: 2027, m: 1 });
    expect(parseCalendarFilters({ when: "dates", from: "2027-03-05" }, now).month).toEqual({ y: 2027, m: 3 });
    expect(parseCalendarFilters({ when: "next", month: "2027-02" }, now).month).toEqual({ y: 2027, m: 2 });
  });
  it("keeps months between this month and 12 months ahead", () => {
    expect(parseCalendarFilters({ month: "2025-05" }, now).month).toEqual({ y: 2026, m: 12 });
    expect(parseCalendarFilters({ month: "2030-01" }, now).month).toEqual({ y: 2027, m: 12 });
    expect(parseCalendarFilters({ month: "2026-13" }, now).month).toEqual({ y: 2026, m: 12 });
  });
  it("goes back to the month of the first show on the site", () => {
    const first = firstMonth(now, "2026-09-12T18:00:00Z");
    expect(first).toEqual({ y: 2026, m: 9 });
    expect(parseCalendarFilters({ month: "2026-10" }, now, first).month).toEqual({ y: 2026, m: 10 });
    expect(parseCalendarFilters({ month: "2026-05" }, now, first).month).toEqual({ y: 2026, m: 9 });
    expect(firstMonth(now, null)).toEqual({ y: 2026, m: 12 });
    expect(firstMonth(now, "2027-02-01T18:00:00Z")).toEqual({ y: 2026, m: 12 });
  });
  it("drops a day outside the month", () => {
    expect(parseCalendarFilters({ day: "2027-01-03" }, now).day).toBeNull();
    expect(parseCalendarFilters({ month: "2027-02", day: "2027-02-30" }, now).day).toBeNull();
  });
});

describe("calendarHref", () => {
  const f = parseCalendarFilters({}, now);
  it("leaves the defaults out", () => {
    expect(calendarHref(f, {}, now)).toBe("/shows/calendar");
  });
  it("adds month, day, country and filters", () => {
    expect(calendarHref(f, { month: { y: 2027, m: 1 } }, now)).toBe("/shows/calendar?month=2027-01");
    expect(calendarHref(f, { country: "SA" }, now)).toBe("/shows/calendar?in=sa");
    expect(calendarHref(f, { country: null }, now)).toBe("/shows/calendar?in=all");
    expect(calendarHref(f, { day: "2026-12-10", city: "cairo", comedian: "momos" }, now)).toBe(
      "/shows/calendar?city=cairo&comedian=momos&day=2026-12-10",
    );
    expect(calendarHref(f, { q: "momo", zone: "inbound", hideSoldOut: true }, now)).toBe("/shows/calendar?q=momo&zone=inbound&soldout=hide");
  });
  it("goes to the When filter's first month and leaves it out of the address", () => {
    const jan = { ...f, month: { y: 2027, m: 2 } };
    expect(calendarHref(jan, { when: "next" }, now)).toBe("/shows/calendar?when=next");
    expect(calendarHref(jan, { when: "all" }, now)).toBe("/shows/calendar");
    expect(calendarHref(jan, { city: "cairo" }, now)).toBe("/shows/calendar?city=cairo&month=2027-02");
  });
  it("clears the day when the month changes", () => {
    const g = { ...f, day: "2026-12-10" };
    expect(calendarHref(g, { month: { y: 2027, m: 1 } }, now)).toBe("/shows/calendar?month=2027-01");
  });
});

describe("switching between List and Calendar", () => {
  it("keeps every filter both ways", () => {
    const list = parseShowsFilters({ q: "momo", in: "lb", city: "beirut", comedian: "x", when: "weekend", zone: "outbound", soldout: "hide", sort: "new", page: "2" });
    expect(calendarHrefFromList(list, now)).toBe("/shows/calendar?q=momo&when=weekend&zone=outbound&in=lb&city=beirut&comedian=x&soldout=hide");
    expect(calendarHrefFromList(parseShowsFilters({}), now)).toBe("/shows/calendar");
    expect(calendarHrefFromList(parseShowsFilters({ past: "1", city: "cairo" }), now)).toBe("/shows/calendar?city=cairo");
    const cal = parseCalendarFilters({ city: "cairo", in: "eg", when: "next", lang: "arabic", month: "2027-02", day: "2027-02-03" }, now);
    expect(listHrefFromCalendar(cal)).toBe("/shows?when=next&city=cairo&lang=arabic");
    expect(listHrefFromCalendar(parseCalendarFilters({}, now))).toBe("/shows");
  });
});

describe("calendarToShowsFilters", () => {
  it("asks for the whole month", () => {
    const s = calendarToShowsFilters(parseCalendarFilters({ month: "2027-02", in: "eg", zone: "local" }, now), now);
    expect(s).toMatchObject({ when: "dates", from: "2027-02-01", to: "2027-02-28", country: "EG", zone: "local" });
  });
  it("narrows the month to the When filter's days", () => {
    const s = calendarToShowsFilters(parseCalendarFilters({ when: "dates", from: "2026-12-20", to: "2027-01-05" }, now), now);
    expect(s).toMatchObject({ from: "2026-12-20", to: "2026-12-31" });
    // 8 Dec 2026 is a Tuesday: this weekend is Fri 11 and Sat 12 Dec.
    expect(calendarToShowsFilters(parseCalendarFilters({ when: "weekend" }, now), now)).toMatchObject({ from: "2026-12-11", to: "2026-12-12" });
    expect(calendarToShowsFilters(parseCalendarFilters({ when: "next", month: "2026-12" }, now), now)).toBeNull();
  });
  it("This week is today and the six days after it (Dina, 2026-12-12)", () => {
    expect(calendarToShowsFilters(parseCalendarFilters({ when: "week" }, now), now)).toMatchObject({ from: "2026-12-08", to: "2026-12-14" });
  });
  it("knows which days are inside the When filter", () => {
    const f = parseCalendarFilters({ when: "weekend" }, now);
    expect(inWhen("2026-12-11", f, now)).toBe(true);
    expect(inWhen("2026-12-10", f, now)).toBe(false);
    expect(inWhen("2026-12-01", parseCalendarFilters({}, now), now)).toBe(true);
  });
});

describe("monthWeeks", () => {
  it("starts weeks on Sunday", () => {
    const weeks = monthWeeks({ y: 2026, m: 12 }); // 1 Dec 2026 is a Tuesday
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toEqual({ iso: "2026-11-29", day: 29, inMonth: false });
    expect(weeks[0][2]).toEqual({ iso: "2026-12-01", day: 1, inMonth: true });
    expect(weeks[4][6]).toEqual({ iso: "2027-01-02", day: 2, inMonth: false });
  });
  it("has 4 weeks for a February that starts on Sunday", () => {
    expect(monthWeeks({ y: 2026, m: 2 })).toHaveLength(4);
  });
});

describe("groupByDay", () => {
  it("uses Cairo days and sorts by time", () => {
    const m = groupByDay([
      { starts_at: "2026-12-10T19:00:00Z" },
      { starts_at: "2026-12-10T17:30:00Z" },
      { starts_at: "2026-12-10T22:30:00Z" }, // 00:30 on 11 Dec in Cairo
    ]);
    expect(m.get("2026-12-10")?.map((s) => s.starts_at)).toEqual(["2026-12-10T17:30:00Z", "2026-12-10T19:00:00Z"]);
    expect(m.get("2026-12-11")).toHaveLength(1);
  });
});

describe("pickDay", () => {
  const f = parseCalendarFilters({}, now);
  it("uses the picked day", () => {
    expect(pickDay({ ...f, day: "2026-12-20" }, new Map(), now)).toBe("2026-12-20");
  });
  it("uses today when it has shows, else the next day with shows", () => {
    expect(pickDay(f, new Map([["2026-12-08", [1]], ["2026-12-10", [1]]]), now)).toBe("2026-12-08");
    expect(pickDay(f, new Map([["2026-12-10", [1]]]), now)).toBe("2026-12-10");
    expect(pickDay(f, new Map(), now)).toBe("2026-12-08");
  });
  it("uses the first day with shows in another month", () => {
    const g = parseCalendarFilters({ month: "2027-01" }, now);
    expect(pickDay(g, new Map([["2027-01-09", [1]], ["2027-01-04", [1]]]), now)).toBe("2027-01-04");
    expect(pickDay(g, new Map(), now)).toBeNull();
  });
});

describe("labels", () => {
  it("formats day headings and short times", () => {
    expect(dayHeading("2026-12-10")).toEqual({ weekday: "Thursday", date: "10 December", short: "Thu 10 Dec" });
    expect(shortTime(new Date("2026-12-10T18:00:00Z"))).toBe("8 PM");
    expect(shortTime(new Date("2026-12-10T17:30:00Z"))).toBe("7:30 PM");
    expect(addMonths({ y: 2026, m: 12 }, 1)).toEqual({ y: 2027, m: 1 });
  });
});

describe("day panel helpers", () => {
  const now = new Date("2026-12-08T10:00:00Z");
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(monthOfDay("2027-01-05")).toEqual({ y: 2027, m: 1 });
  });
  it("moves between days, into past days, never before the first month or past the last month", () => {
    expect(dayMover("2026-12-10", now)).toEqual({ prev: "2026-12-09", next: "2026-12-11" });
    expect(dayMover("2026-12-08", now)).toEqual({ prev: "2026-12-07", next: "2026-12-09" });
    expect(dayMover("2026-12-01", now)).toEqual({ prev: null, next: "2026-12-02" });
    expect(dayMover("2026-12-01", now, { y: 2026, m: 9 })).toEqual({ prev: "2026-11-30", next: "2026-12-02" });
    expect(dayMover("2026-09-01", now, { y: 2026, m: 9 })).toEqual({ prev: null, next: "2026-09-02" });
    expect(dayMover("2027-12-31", now)).toEqual({ prev: "2027-12-30", next: null });
  });
});
