import { describe, expect, it } from "vitest";
import { googleCheckDue, isOnGoogle, parseSitemap, pickSite, searchError } from "./google-search";

const SITE = "https://www.comedyradar.net";

describe("google search console answers", () => {
  it("finds our property, the whole domain first", () => {
    const prefix = { siteUrl: `${SITE}/`, permissionLevel: "siteFullUser" };
    expect(pickSite({ siteEntry: [prefix, { siteUrl: "sc-domain:comedyradar.net", permissionLevel: "siteOwner" }] }, SITE)).toEqual({ url: "sc-domain:comedyradar.net", full: true });
    expect(pickSite({ siteEntry: [prefix] }, SITE)?.url).toBe(`${SITE}/`);
    expect(pickSite({ siteEntry: [{ ...prefix, permissionLevel: "siteRestrictedUser" }] }, SITE)?.full).toBe(false);
    expect(pickSite({ siteEntry: [{ ...prefix, permissionLevel: "siteUnverifiedUser" }, { siteUrl: "https://other.example/", permissionLevel: "siteOwner" }] }, SITE)).toBeNull();
    expect(pickSite({}, SITE)).toBeNull();
  });
  it("reads the sitemap line", () => {
    const body = { sitemap: [{ path: `${SITE}/sitemap.xml`, lastDownloaded: "2026-12-30T10:00:00Z", errors: "2" }] };
    expect(parseSitemap(body, SITE)).toEqual({ read_at: "2026-12-30T10:00:00Z", errors: 2 });
    expect(parseSitemap({ sitemap: [{ path: "https://comedyradarnetwork.vercel.app/sitemap.xml" }] }, SITE)).toBeNull();
  });
  it("tells pages on Google from the rest", () => {
    const answer = (verdict: string) => ({ inspectionResult: { indexStatusResult: { verdict } } });
    expect(isOnGoogle(answer("PASS"))).toBe(true);
    expect(isOnGoogle(answer("NEUTRAL"))).toBe(false);
    expect(isOnGoogle(answer("VERDICT_UNSPECIFIED"))).toBeNull();
    expect(isOnGoogle(null)).toBeNull();
  });
  it("explains refusals", () => {
    expect(searchError(403, { error: { message: "Google Search Console API has not been used in project 1 before or it is disabled." } })).toMatch(/Turn on/);
    expect(searchError(403, { error: { message: "User does not have sufficient permission" } })).toMatch(/Full permission/);
  });
  it("checks once a day and retries failures sooner", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    expect(googleCheckDue(null, now)).toBe(true);
    expect(googleCheckDue({ ok: true, checked_at: "2026-12-31T00:05:00Z" }, now)).toBe(false);
    expect(googleCheckDue({ ok: true, checked_at: "2026-12-30T12:00:00Z" }, now)).toBe(true);
    expect(googleCheckDue({ ok: false, checked_at: "2026-12-31T11:40:00Z" }, now)).toBe(true);
  });
});
