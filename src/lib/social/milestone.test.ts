import { describe, expect, it } from "vitest";
import { cleanMilestoneNumber, isMilestoneType, milestoneCaption, milestoneFileName, milestoneNumberSize } from "./milestone";

describe("cleanMilestoneNumber", () => {
  it("keeps digits, comma, K and a final plus", () => {
    expect(cleanMilestoneNumber("110")).toBe("110");
    expect(cleanMilestoneNumber(" 100+ ")).toBe("100+");
    expect(cleanMilestoneNumber("1,000+")).toBe("1,000+");
    expect(cleanMilestoneNumber("1k+")).toBe("1K+");
  });
  it("drops other characters and a plus that is not last", () => {
    expect(cleanMilestoneNumber("about 50 shows!")).toBe("50");
    expect(cleanMilestoneNumber("+50")).toBe("50");
    expect(cleanMilestoneNumber("5+0+")).toBe("50+");
  });
  it("is empty without a digit and caps the length", () => {
    expect(cleanMilestoneNumber("abc")).toBe("");
    expect(cleanMilestoneNumber("+")).toBe("");
    expect(cleanMilestoneNumber(null)).toBe("");
    expect(cleanMilestoneNumber("12345678")).toBe("123456");
  });
});

describe("milestoneNumberSize", () => {
  it("keeps the approved size for short numbers", () => {
    expect(milestoneNumberSize("comedians", "110")).toBe(430);
    expect(milestoneNumberSize("groups", "16")).toBe(420);
    expect(milestoneNumberSize("shows", "52")).toBe(430);
    expect(milestoneNumberSize("venues", "52")).toBe(430);
  });
  it("gets smaller for longer numbers", () => {
    expect(milestoneNumberSize("comedians", "1,000+")).toBeLessThan(430);
    expect(milestoneNumberSize("groups", "110")).toBeLessThan(420);
    // Dina, 2026-12-09: "100" went outside the ticket at 430px.
    expect(milestoneNumberSize("shows", "100")).toBeLessThan(370);
    expect(milestoneNumberSize("shows", "10K+")).toBeLessThan(milestoneNumberSize("shows", "100"));
  });
});

describe("milestoneCaption", () => {
  it("puts the number in the first line of each type", () => {
    expect(milestoneCaption("comedians", "110").split("\n")[0]).toBe("🎤 110 comedians are now on Comedy Radar!");
    expect(milestoneCaption("groups", "16").split("\n")[0]).toBe("💬 16 comedy groups and clubs are now on Comedy Radar!");
    expect(milestoneCaption("shows", "100+").split("\n")[0]).toBe("🎟 100+ comedy shows listed on Comedy Radar so far!");
    expect(milestoneCaption("venues", "52", "23").split("\n")[0]).toBe("📍 52 comedy venues in 23 cities are now on Comedy Radar!");
  });
  it("handles one city and no cities", () => {
    expect(milestoneCaption("venues", "5", "1").split("\n")[0]).toBe("📍 5 comedy venues in 1 city are now on Comedy Radar!");
    expect(milestoneCaption("venues", "5").split("\n")[0]).toBe("📍 5 comedy venues are now on Comedy Radar!");
  });
  it("is not about Egypt only and ends with hashtags", () => {
    for (const t of ["comedians", "groups", "shows", "venues"] as const) {
      const c = milestoneCaption(t, "10", "2");
      expect(c).not.toMatch(/egypt/i);
      expect(c.split("\n").at(-1)).toMatch(/^#standupcomedy #comedyradar/);
      expect(c).toContain("link in bio");
    }
  });
});

describe("other helpers", () => {
  it("checks the type and names the file", () => {
    expect(isMilestoneType("venues")).toBe(true);
    expect(isMilestoneType("tours")).toBe(false);
    expect(milestoneFileName("comedians", "100+")).toBe("comedy-radar-milestone-comedians-100-plus.png");
    expect(milestoneFileName("shows", "1,000")).toBe("comedy-radar-milestone-shows-1000.png");
  });
});
