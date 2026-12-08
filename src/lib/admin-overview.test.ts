import { describe, expect, it } from "vitest";
import { emptySlides, followerGain, gainText, instagramProblem, plural, problemCount } from "./admin-overview";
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
    expect(problemCount(calm, null)).toBe(0);
    const busy: Attention = {
      ...calm,
      queue: [{ type: "claims", count: 2, oldest: null }, { type: "shows", count: 1, oldest: null }],
      no_poster: { count: 38, items: [] },
      spotlight_live: 3,
    };
    expect(emptySlides(busy)).toBe(1);
    expect(problemCount(busy, "No token")).toBe(4);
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
});
