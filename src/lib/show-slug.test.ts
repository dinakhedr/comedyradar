import { describe, expect, it } from "vitest";
import { checkShowSlug, cleanShowSlug, suggestShowSlug } from "./show-slug";

describe("suggestShowSlug", () => {
  it("uses the title and date", () => {
    expect(suggestShowSlug("Taher Live in Cairo", "Taher El Moataz Bellah", "2026-12-26")).toBe("taher-live-in-cairo-2026-12-26");
  });
  it("uses the performer when the title is only Arabic", () => {
    expect(suggestShowSlug("ليلة كوميدية - الحرب العالمية التالتة", "Taher El Moataz Bellah", "2026-12-26")).toBe("taher-el-moataz-bellah-2026-12-26");
  });
  it("falls back to show when nothing is in English", () => {
    expect(suggestShowSlug("ليلة كوميدية", "طاهر", "2026-12-26")).toBe("show-2026-12-26");
    expect(suggestShowSlug("", null, "2026-12-26")).toBe("show-2026-12-26");
  });
  it("leaves the date out until there is one", () => {
    expect(suggestShowSlug("Wit Night", null, "")).toBe("wit-night");
    expect(suggestShowSlug("Wit Night", null, "soon")).toBe("wit-night");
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
