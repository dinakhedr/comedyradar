import { describe, expect, it } from "vitest";
import { checkShowSlug, cleanShowSlug, suggestShowSlug } from "./show-slug";

describe("suggestShowSlug", () => {
  it("uses the comedian, city and date", () => {
    expect(suggestShowSlug("Taher El Moataz Bellah", "Cairo", "2026-12-26", "Taher Live")).toBe("taher-el-moataz-bellah-cairo-2026-12-26");
  });
  it("uses a group's name the same way", () => {
    expect(suggestShowSlug("Wit Squad", "Alexandria", "2026-12-26", "Wit Night")).toBe("wit-squad-alexandria-2026-12-26");
  });
  it("uses the title when the performer's name is only Arabic", () => {
    expect(suggestShowSlug("طاهر", "Cairo", "2026-12-26", "Taher Live")).toBe("taher-live-cairo-2026-12-26");
  });
  it("falls back to show when nothing is in English", () => {
    expect(suggestShowSlug("طاهر", "Cairo", "2026-12-26", "ليلة كوميدية")).toBe("show-cairo-2026-12-26");
    expect(suggestShowSlug(null, null, "2026-12-26")).toBe("show-2026-12-26");
  });
  it("doesn't repeat the city when the name ends with it", () => {
    expect(suggestShowSlug("Comedy Club Cairo", "Cairo", "2026-12-26")).toBe("comedy-club-cairo-2026-12-26");
  });
  it("leaves out the city and date until they are known", () => {
    expect(suggestShowSlug("Badr Nour", "", "")).toBe("badr-nour");
    expect(suggestShowSlug("Badr Nour", "Giza", "soon")).toBe("badr-nour-giza");
  });
});

describe("cleanShowSlug and checkShowSlug", () => {
  it("cleans what was typed", () => {
    expect(cleanShowSlug("  Taher LIVE!! Café & Friends ")).toBe("taher-live-cafe-and-friends");
    expect(cleanShowSlug("comedyradar/shows/x")).toBe("comedyradar-shows-x");
  });
  it("keeps up to 80 characters", () => {
    expect(cleanShowSlug("a".repeat(100))).toHaveLength(80);
  });
  it("empty means use the suggestion", () => {
    expect(checkShowSlug("   ")).toEqual({ slug: null });
  });
  it("refuses too short, number-only, Arabic-only and reserved links", () => {
    expect(checkShowSlug("ab").error).toBeTruthy();
    expect(checkShowSlug("2026-12-26").error).toBeTruthy();
    expect(checkShowSlug("طاهر").error).toBeTruthy();
    expect(checkShowSlug("Calendar").error).toBeTruthy();
  });
  it("accepts a good link", () => {
    expect(checkShowSlug("Taher Live 26 Dec")).toEqual({ slug: "taher-live-26-dec" });
  });
});
