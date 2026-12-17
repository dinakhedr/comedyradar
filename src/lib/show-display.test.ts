import { describe, expect, it } from "vitest";
import type { ShowRow } from "@/lib/data/types";
import { cardBadge, countryLabel, pastBadge, showCountry, joinNames, lineupRest, placeBadge, typeBadge } from "./show-display";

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
