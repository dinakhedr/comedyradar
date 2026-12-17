import { describe, expect, it } from "vitest";
import { cairoMidnight, formatMonthRange, showCardDate, parseWhen, whenRange } from "./dates";

describe("parseWhen", () => {
  it("defaults to this month", () => {
    expect(parseWhen(undefined)).toBe("month");
    expect(parseWhen("nonsense")).toBe("month");
    expect(parseWhen(["tonight"])).toBe("tonight");
  });
});

describe("cairoMidnight", () => {
  it("handles winter time (UTC+2)", () => {
    expect(cairoMidnight(2026, 12, 1).toISOString()).toBe("2026-11-30T22:00:00.000Z");
  });
  it("handles summer time (UTC+3)", () => {
    expect(cairoMidnight(2026, 7, 15).toISOString()).toBe("2026-07-14T21:00:00.000Z");
  });
});

describe("whenRange", () => {
  // Thursday 26 Nov 2026, 02:27 in Cairo
  const thu = new Date("2026-11-26T00:27:00Z");

  it("tonight ends at Cairo midnight", () => {
    const r = whenRange("tonight", thu);
    expect(r.from).toEqual(thu);
    expect(r.to.toISOString()).toBe("2026-11-26T22:00:00.000Z");
  });

  it("this weekend is Friday and Saturday", () => {
    const r = whenRange("weekend", thu);
    expect(r.from.toISOString()).toBe("2026-11-26T22:00:00.000Z"); // Fri 27 Nov 00:00 Cairo
    expect(r.to.toISOString()).toBe("2026-11-28T22:00:00.000Z"); // Sun 29 Nov 00:00 Cairo
  });

  it("during the weekend it starts now", () => {
    const sat = new Date("2026-11-28T18:00:00Z");
    const r = whenRange("weekend", sat);
    expect(r.from).toEqual(sat);
    expect(r.to.toISOString()).toBe("2026-11-28T22:00:00.000Z");
  });

  it("this month is the rest of the current calendar month in Cairo", () => {
    const r = whenRange("month", thu);
    expect(r.from).toEqual(thu);
    // Thu 26 Nov: until midnight Cairo on 1 Dec.
    expect(r.to.toISOString()).toBe("2026-11-30T22:00:00.000Z");
    const dec = new Date("2026-12-10T10:00:00Z");
    expect(whenRange("month", dec).to.toISOString()).toBe("2026-12-31T22:00:00.000Z");
  });

  it("this month leaves out next-month shows late in a month", () => {
    const lateNov = new Date("2026-11-27T02:00:00Z");
    const show = Date.parse("2026-12-02T17:00:00Z");
    expect(show).toBeGreaterThanOrEqual(whenRange("month", lateNov).to.getTime());
  });
});

describe("showCardDate", () => {
  const now = new Date("2026-11-26T10:00:00Z"); // Thu 12:00 Cairo
  it("gives month, day and time, and TONIGHT for today", () => {
    expect(showCardDate(new Date("2026-11-26T18:30:00Z"), now)).toEqual({
      month: "NOV",
      day: 26,
      time: "8:30 PM",
      tonight: true,
      year: null,
    });
  });
  it("is not tonight on another day", () => {
    expect(showCardDate(new Date("2026-12-05T18:30:00Z"), now)).toEqual({
      month: "DEC",
      day: 5,
      time: "8:30 PM",
      tonight: false,
      year: null,
    });
  });
  it("adds the year for a show in another year", () => {
    expect(showCardDate(new Date("2025-12-05T18:30:00Z"), now)).toMatchObject({ day: 5, month: "DEC", year: 2025 });
  });
  it("leaves out the year for next year's shows", () => {
    expect(showCardDate(new Date("2027-01-09T19:00:00Z"), now)).toMatchObject({ day: 9, month: "JAN", year: null });
  });
  it("uses the Cairo day, not the UTC day", () => {
    // 23:30 UTC on 30 Nov is 1:30 AM on 1 Dec in Cairo
    expect(showCardDate(new Date("2026-11-30T23:30:00Z"), now)).toMatchObject({
      month: "DEC",
      day: 1,
      time: "1:30 AM",
    });
  });
});

describe("formatMonthRange", () => {
  it("shows one month or a range", () => {
    expect(formatMonthRange(new Date("2026-12-01T18:00:00Z"), new Date("2026-12-20T18:00:00Z"))).toBe("Dec");
    expect(formatMonthRange(new Date("2026-12-01T18:00:00Z"), new Date("2027-02-20T18:00:00Z"))).toBe("Dec – Feb");
  });
});
