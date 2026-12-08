import { describe, expect, it } from "vitest";
import { GROUP_LABEL, GROUP_TAG, groupKind, groupTypeFlags } from "./group-kind";
import { groupShowBadge, lineupRest } from "./show-display";

describe("groupKind", () => {
  it("tells groups, clubs and show organisers apart", () => {
    expect(groupKind({})).toBe("group");
    expect(groupKind({ is_club: true })).toBe("club");
    expect(groupKind({ is_organiser: true })).toBe("organiser");
    expect(GROUP_TAG.organiser).toBe("Organiser");
    expect(GROUP_LABEL.organiser).toBe("Show organiser");
  });
});

describe("groupTypeFlags", () => {
  it("maps the admin Type choice to the two flags", () => {
    expect(groupTypeFlags("group")).toEqual({ is_club: false, is_organiser: false });
    expect(groupTypeFlags("club")).toEqual({ is_club: true, is_organiser: false });
    expect(groupTypeFlags("organiser")).toEqual({ is_club: false, is_organiser: true });
    expect(groupTypeFlags(null)).toEqual({ is_club: false, is_organiser: false });
  });
});

describe("show organiser shows", () => {
  it("are a Lineup, not a Group show", () => {
    expect(groupShowBadge({ headliner_is_organiser: true }, "purple")).toEqual({ label: "Lineup", tone: "purple", icon: "lineup" });
    expect(groupShowBadge({ headliner_is_club: true }, "purple").label).toBe("Club show");
  });

  it("always list their comedians on the card", () => {
    const show = { headliner_name: "Fekr Production", lineup_names: ["Fekr Production", "Ahmed Khairy", "Bola Samuel"], equal_lineup: false };
    expect(lineupRest(show)).toEqual([]);
    expect(lineupRest({ ...show, headliner_is_organiser: true })).toEqual(["Ahmed Khairy", "Bola Samuel"]);
  });
});
