import { describe, expect, it } from "vitest";
import { emptySlides, followerGain, gainText, instagramProblem, pagesProblem, plural, problemCount, sitemapProblem, usedPercent } from "./admin-overview";
import type { Attention } from "./data/admin";

const none = { count: 0, items: [] };
const calm: Attention = {
  queue: [{ type: "claims", count: 0, oldest: null }],
  no_ticket: none,
  no_poster: none,
  spotlight_slides: 4,
  spotlight_live: 4,
  spotlight_ending: [],
  messages: none,
  no_manager: none,
  errors: { count: 0, times: 0 },
  tours_done: none,
  instagram: { ok: true, checked_at: "2026-12-09T00:05:00Z", message: null, token_ends: "2027-02-05" },
};
const now = new Date("2026-12-09T12:00:00Z");

describe("overview numbers", () => {
  it("works out follower gains", () => {
    expect(followerGain(25, 28)).toBe(3);
    expect(followerGain(null, 28)).toBeNull();
    expect(gainText(3)).toBe("▲ 3");
    expect(gainText(-2)).toBe("▼ 2");
    expect(gainText(0)).toBe("No change");
  });
  it("says 1 show / 2 shows", () => {
    expect(plural(1, "show")).toBe("1 show");
    expect(plural(2, "city", "cities")).toBe("2 cities");
  });
});

describe("needs attention", () => {
  it("counts only the cards with something to fix", () => {
    expect(problemCount(calm)).toBe(0);
    const busy: Attention = {
      ...calm,
      queue: [{ type: "claims", count: 2, oldest: null }, { type: "shows", count: 1, oldest: null }],
      no_poster: { count: 38, items: [] },
      spotlight_live: 3,
    };
    expect(emptySlides(busy)).toBe(1);
    expect(problemCount(busy)).toBe(3);
  });
  it("spots Instagram problems", () => {
    expect(instagramProblem(calm.instagram, true, now, "2026-12-09")).toBeNull();
    expect(instagramProblem(calm.instagram, false, now, "2026-12-09")).toMatch(/Not connected/);
    expect(instagramProblem({ ...calm.instagram!, ok: false, message: "token expired" }, true, now, "2026-12-09")).toMatch(/token expired/);
    expect(instagramProblem({ ...calm.instagram!, checked_at: "2026-12-05T00:00:00Z" }, true, now, "2026-12-09")).toMatch(/over 2 days/);
    expect(instagramProblem({ ...calm.instagram!, token_ends: "2026-12-19" }, true, now, "2026-12-09")).toBe(
      "The Instagram token runs out in 10 days. Make a new one in Meta.",
    );
  });
  it("warns the same day when the automatic Instagram save is missed", () => {
    // Opening Insights keeps checked_at fresh, so only the schedule's own time counts.
    expect(instagramProblem(calm.instagram, true, now, "2026-12-09", "2026-12-09T00:05:00Z")).toBeNull();
    expect(instagramProblem(calm.instagram, true, now, "2026-12-09", "2026-12-08T22:06:00Z")).toMatch(/since Wed 9 Dec,? 00:06/);
  });
  it("lists what is wrong on Google", () => {
    const good = {
      ok: true,
      checked_at: "2026-12-09T10:00:00Z",
      message: null,
      report: { sitemap: { read_at: "2026-12-08T10:00:00Z", errors: 0 }, main: { checked: 13, missing: [] as string[] }, others: { checked: 20, found: 4 } },
    };
    expect(pagesProblem(good)).toBeNull();
    expect(sitemapProblem(good, now)).toBeNull();
    expect(pagesProblem(null)).toBe("Not checked yet.");
    expect(sitemapProblem({ ...good, ok: false, message: "Refused" }, now)).toBe("Refused");
    expect(pagesProblem({ ...good, report: { ...good.report, main: { checked: 13, missing: ["/", "/faq"] } } })).toBe("2 main pages not on Google.");
    expect(sitemapProblem({ ...good, report: { ...good.report, sitemap: { read_at: "2026-11-01T10:00:00Z", errors: 0 } } }, now)).toMatch(/not read the sitemap since/);
    expect(sitemapProblem({ ...good, report: { ...good.report, sitemap: null } }, now)).toMatch(/no sitemap/);
  });
  it("works out the share of the free Supabase space", () => {
    const MB = 1024 ** 2;
    expect(usedPercent(180 * MB, 1024 * MB)).toBe(18);
    expect(usedPercent(100, 1024 * MB)).toBe(1);
  });
});
