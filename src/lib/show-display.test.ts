import { describe, expect, it } from "vitest";
import type { ShowRow } from "@/lib/data/types";
import { cardActs, cardBadge, countryLabel, dropGroupNames, pastBadge, showCountry, joinNames, lineupRest, placeBadge, typeBadge } from "./show-display";

const show = (over: Partial<ShowRow> = {}): ShowRow => ({
  id: "1", slug: "s", title: "T", starts_at: "2026-12-01T18:00:00Z", status: "published", zone: "local",
  display_signal: "none", ticket_url: null, poster_url: null, tour_id: null, city_name: "Cairo", city_slug: "cairo",
  country_code: "EG", venue_name: null, headliner_type: "comedian", headliner_name: "A", headliner_slug: "a",
  headliner_photo_url: null, headliner_is_club: false, comedian_ids: [], group_ids: [], performer_count: 1, lineup_names: ["A"], free_entry: false, equal_lineup: true, ...over,
});

describe("card pills", () => {
  it("shows the signal for shows in Egypt", () => {
    expect(cardBadge(show({ display_signal: "new" }))).toEqual({ label: "New", tone: "yellow", icon: "new" });
    expect(cardBadge(show({ display_signal: "strong" }))?.label).toBe("Strong");
    expect(cardBadge(show())).toBeNull();
  });
  it("keeps the signal outside Egypt (the country is in the date strip)", () => {
    expect(cardBadge(show({ country_code: "AE", display_signal: "new" }))).toEqual({ label: "New", tone: "yellow", icon: "new" });
    expect(cardBadge(show({ country_code: "SA", status: "sold_out" }))?.label).toBe("Sold out");
    expect(placeBadge(show())).toBeNull();
  });
  it("names every country for the card flag, Egypt included", () => {
    expect(showCountry(show())).toEqual({ code: "eg", label: "Egypt" });
    expect(showCountry(show({ country_code: "AE" }))).toEqual({ code: "ae", label: "UAE" });
    expect(showCountry(show({ country_code: "" }))).toBeNull();
  });
  it("uses short country names", () => {
    expect(countryLabel("gb")).toBe("UK");
    expect(countryLabel("SA")).toBe("KSA");
    expect(countryLabel("JO")).toBe("Jordan");
    expect(countryLabel("ps")).toBe("Palestine");
  });
});

describe("club shows", () => {
  it("get no group, club or organiser pill on cards", () => {
    expect(cardBadge(show({ headliner_type: "group" }))).toBeNull();
    expect(cardBadge(show({ headliner_type: "group", headliner_is_club: true }))).toBeNull();
    expect(cardBadge(show({ headliner_type: "group", headliner_is_organiser: true }))).toBeNull();
    expect(pastBadge(show({ headliner_type: "group", headliner_is_club: true }))).toBeNull();
    expect(cardBadge(show({ headliner_type: "group", display_signal: "new" }))?.label).toBe("New");
  });
  it("say Club show in teal on the Spotlight slide", () => {
    expect(typeBadge(show({ headliner_type: "group", headliner_is_club: true }))).toEqual({ label: "Club show", tone: "teal" });
  });
  it("show no Solo or Lineup pill on the Spotlight slide", () => {
    expect(typeBadge(show())).toBeNull();
    expect(typeBadge(show({ performer_count: 3 }))).toBeNull();
  });
});

describe("lineup on the card", () => {
  it("is empty when the main act is alone", () => {
    expect(lineupRest(show())).toEqual([]);
    expect(lineupRest(show({ lineup_names: [] }))).toEqual([]);
  });
  it("lists everyone after the main act, in order", () => {
    expect(lineupRest(show({ headliner_name: "Badr Nour", lineup_names: ["Badr Nour", "Fekry Tarek", "Reem Nabil"] }))).toEqual(["Fekry Tarek", "Reem Nabil"]);
  });
  it("names only the main act unless 'Show all comedians equally' is ticked", () => {
    expect(lineupRest(show({ equal_lineup: false, headliner_name: "Badr Nour", lineup_names: ["Badr Nour", "Fekry Tarek"] }))).toEqual([]);
  });
  it("copes with rows from before the lineup column existed", () => {
    expect(lineupRest(show({ lineup_names: undefined as unknown as string[] }))).toEqual([]);
  });
  it("joins names the way people say them", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A and B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
  });
});

describe("comedians only on cards (Dina, 2026-12-18)", () => {
  it("never names a group, club or organiser main act", () => {
    const room = show({ headliner_type: "group", headliner_is_organiser: true, headliner_name: "ROOM Art Space", lineup_names: ["ROOM Art Space", "Hakeem Diab", "Mai Sabry"] });
    expect(cardActs(room)).toEqual({ lead: null, rest: ["Hakeem Diab", "Mai Sabry"] });
    const club = show({ headliner_type: "group", headliner_is_club: true, equal_lineup: false, headliner_name: "Konafa Comedy Night", lineup_names: ["Ali ElRashidy"] });
    expect(cardActs(club)).toEqual({ lead: null, rest: ["Ali ElRashidy"] });
    expect(cardActs(show({ headliner_type: "group", headliner_name: "Troupe", lineup_names: ["Troupe"] }))).toEqual({ lead: null, rest: [] });
  });
  it("keeps a comedian main act first", () => {
    expect(cardActs(show({ headliner_name: "A", lineup_names: ["A", "B"] }))).toEqual({ lead: "A", rest: ["B"] });
    expect(cardActs(show({ equal_lineup: false, headliner_name: "A", lineup_names: ["A", "B"] }))).toEqual({ lead: "A", rest: [] });
  });
  it("takes group names out of rows that have a group on the bill", () => {
    const rows = [show({ group_ids: ["g"], lineup_names: ["A", "Konafa Comedy Night", "B"] }), show({ lineup_names: ["Konafa Comedy Night"] })];
    const out = dropGroupNames(rows, ["Konafa Comedy Night"]);
    expect(out[0].lineup_names).toEqual(["A", "B"]);
    expect(out[1]).toBe(rows[1]);
  });
});
