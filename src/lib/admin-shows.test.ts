import { describe, expect, it } from "vitest";
import { citiesSummary, groupCities, isSignal, parseIdList, periodOf, showStatusOf, showTab, ticketCheck, zoneOf } from "./admin-shows";

describe("admin shows filters", () => {
  it("falls back to safe defaults", () => {
    expect(showTab("tours")).toBe("tours");
    expect(showTab("nope")).toBe("shows");
    expect(showTab(undefined)).toBe("shows");
    expect(periodOf("past")).toBe("past");
    expect(periodOf("x")).toBe("upcoming");
    expect(zoneOf("inbound")).toBe("inbound");
    expect(zoneOf("mars")).toBe("");
    expect(showStatusOf("asked")).toBe("asked");
    expect(showStatusOf("deleted")).toBe("");
  });
  it("knows the signals", () => {
    expect(isSignal("strong")).toBe(true);
    expect(isSignal("loud")).toBe(false);
  });
  it("checks ticket links", () => {
    expect(ticketCheck(null)).toBe("missing");
    expect(ticketCheck("  ")).toBe("missing");
    expect(ticketCheck("https://tickets.example.com/a")).toBe("ok");
    expect(ticketCheck("javascript:alert(1)")).toBe("bad");
    expect(ticketCheck("ticketsmarche")).toBe("bad");
  });
});

const id = (n: number) => `20000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const CITIES = [
  { id: id(1), name: "Cairo", country_code: "EG", country: "Egypt" },
  { id: id(2), name: "Giza", country_code: "EG", country: "Egypt" },
  { id: id(3), name: "Doha", country_code: "QA", country: "Qatar" },
  { id: id(4), name: "Dubai", country_code: "AE", country: "United Arab Emirates" },
  { id: id(5), name: "Abu Dhabi", country_code: "AE", country: "United Arab Emirates" },
];

describe("cities filter", () => {
  it("reads the ?cities= list safely", () => {
    expect(parseIdList(`${id(1)},${id(2)}`)).toEqual([id(1), id(2)]);
    expect(parseIdList(`${id(1)}, nope,${id(1)}`)).toEqual([id(1)]);
    expect(parseIdList(undefined)).toEqual([]);
    expect(parseIdList(`${id(1)},${id(2)},${id(3)}`, 2)).toHaveLength(2);
  });
  it("groups cities by country in the given order", () => {
    expect(groupCities(CITIES).map((g) => [g.name, g.cities.length])).toEqual([
      ["Egypt", 2],
      ["Qatar", 1],
      ["United Arab Emirates", 2],
    ]);
  });
  it("sums up the picks", () => {
    expect(citiesSummary([], CITIES)).toBe("All cities");
    expect(citiesSummary([id(1), id(2), id(3)], CITIES)).toBe("Egypt, Qatar");
    expect(citiesSummary([id(1), id(2), id(4)], CITIES)).toBe("Egypt, Dubai");
    expect(citiesSummary([id(1)], CITIES)).toBe("Cairo");
    expect(citiesSummary([id(1), id(3), id(4)], CITIES)).toBe("Cairo + 2 more");
  });
});

import { checkOf, inListTab, inWhen, listTabOf, matchesCheck, tourListTab, tourListTabOf, whenOf } from "./admin-shows";

describe("admin shows status tabs", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const future = "2026-12-25T18:00:00Z";
  const past = "2026-12-01T18:00:00Z";
  it("puts each show in its status tab", () => {
    const base = { status: "published", signal: "none", signal_request: null, starts_at: future };
    expect(inListTab(base, "all", now)).toBe(true);
    expect(inListTab(base, "past", now)).toBe(false);
    expect(inListTab({ ...base, starts_at: past }, "past", now)).toBe(true);
    expect(inListTab(base, "published")).toBe(true);
    expect(inListTab(base, "sold_out")).toBe(false);
    expect(inListTab({ ...base, status: "pending" }, "pending")).toBe(true);
    expect(inListTab({ ...base, signal_request: "strong" }, "signal")).toBe(true);
    expect(inListTab({ ...base, signal_request: "none" }, "signal")).toBe(false);
  });
  it("parses tabs and filters safely", () => {
    expect(listTabOf("draft")).toBe("draft");
    expect(listTabOf("x")).toBe("all");
    expect(tourListTabOf("past")).toBe("past");
    expect(tourListTabOf(undefined)).toBe("all");
    expect(whenOf("week")).toBe("week");
    expect(whenOf("past")).toBe("");
    expect(whenOf("x")).toBe("");
    expect(checkOf("no_ticket")).toBe("no_ticket");
    expect(checkOf("asked")).toBe("");
  });
  it("filters by date range", () => {
    expect(inWhen(future, "", now)).toBe(true);
    expect(inWhen(past, "", now)).toBe(false);
    expect(inWhen(future, "week", now)).toBe(true);
    expect(inWhen("2027-01-10T18:00:00Z", "week", now)).toBe(false);
    expect(inWhen("2027-01-10T18:00:00Z", "month", now)).toBe(true);
    expect(inWhen(past, "past", now)).toBe(true);
    expect(inWhen(future, "past", now)).toBe(false);
    expect(inWhen(past, "all", now)).toBe(true);
  });
  it("puts each tour in one tab", () => {
    expect(tourListTab({ status: "published", shows: 3, upcoming: 2 })).toBe("active");
    expect(tourListTab({ status: "published", shows: 0, upcoming: 0 })).toBe("active");
    expect(tourListTab({ status: "published", shows: 3, upcoming: 0 })).toBe("past");
    expect(tourListTab({ status: "pending", shows: 3, upcoming: 3 })).toBe("review");
    expect(tourListTab({ status: "draft", shows: 1, upcoming: 1 })).toBe("drafts");
    expect(tourListTab({ status: "archived", shows: 1, upcoming: 0 })).toBe("archived");
  });
  it("finds the shows behind each Data quality button", () => {
    const base = { status: "published", starts_at: future, venue: "Sawy", ticket_url: "https://x.com", signal: "none", signal_request: null };
    expect(matchesCheck({ ...base, ticket_url: "" }, "no_ticket", now)).toBe(true);
    expect(matchesCheck({ ...base, ticket_url: "  " }, "no_ticket", now)).toBe(true);
    expect(matchesCheck(base, "no_ticket", now)).toBe(false);
    expect(matchesCheck({ ...base, ticket_url: "", starts_at: past }, "no_ticket", now)).toBe(false);
    expect(matchesCheck({ ...base, ticket_url: "", status: "draft" }, "no_ticket", now)).toBe(false);
    expect(matchesCheck({ ...base, venue: null, status: "pending" }, "no_venue", now)).toBe(true);
    expect(matchesCheck({ ...base, venue: null, status: "draft" }, "no_venue", now)).toBe(false);
    expect(matchesCheck({ ...base, signal_request: "strong" }, "signal", now)).toBe(true);
    expect(matchesCheck({ ...base, signal_request: "none" }, "signal", now)).toBe(false);
  });
});
