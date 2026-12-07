import { describe, expect, it } from "vitest";
import { parseNewFollowers, rebuildFollowers, isInstagramToken, pickInstagramAccount, daysUntil, followerNumbers, instagramError, parseInstagramMe, tokenDeadline, tokenEnds, type InstagramStatus } from "./instagram";
import { followerScale } from "@/components/admin/insights/followers-chart";

const status = (s: Partial<InstagramStatus>): InstagramStatus => ({
  checked_at: "2026-12-07T07:00:00Z", ok: true, message: null, username: "comedy_radar", token_since: null, token_ends: null, ...s,
});

describe("parseInstagramMe", () => {
  it("reads the counts", () => {
    expect(parseInstagramMe({ username: "comedy_radar", followers_count: 1520, follows_count: 80, media_count: 210, id: "1" })).toEqual({
      username: "comedy_radar", followers: 1520, follows: 80, posts: 210,
    });
  });
  it("needs a follower count", () => {
    expect(parseInstagramMe({ username: "x" })).toBeNull();
    expect(parseInstagramMe({ followers_count: -1 })).toBeNull();
    expect(parseInstagramMe(null)).toBeNull();
  });
  it("keeps other numbers optional", () => {
    expect(parseInstagramMe({ followers_count: 3 })).toEqual({ username: null, followers: 3, follows: null, posts: null });
  });
});

describe("instagramError", () => {
  it("uses Instagram's message and hides anything like a token", () => {
    const token = "IGAA" + "x".repeat(60);
    expect(instagramError({ error: { message: `Invalid OAuth access token ${token}` } }, 400)).toBe("Invalid OAuth access token …");
    expect(instagramError(null, 500)).toBe("Instagram answered 500");
  });
});

describe("token dates", () => {
  it("turns expires_in into a Cairo day", () => {
    expect(tokenEnds(60 * 86400, new Date("2026-12-07T08:00:00Z"))).toBe("2027-02-05");
    expect(tokenEnds(undefined, new Date())).toBeNull();
  });
  it("only knows an end date when one was saved", () => {
    expect(tokenDeadline(status({ token_since: "2026-12-07", token_ends: "2027-03-01" }))).toBe("2027-03-01");
    expect(tokenDeadline(status({ token_since: "2026-12-07" }))).toBeNull();
    expect(tokenDeadline(null)).toBeNull();
  });
  it("counts days left", () => {
    expect(daysUntil("2026-12-17", "2026-12-07")).toBe(10);
    expect(daysUntil("2026-12-01", "2026-12-07")).toBe(-6);
  });
});

describe("followerNumbers", () => {
  const days = [
    { day: "2026-12-05", followers: 100, posts: 1 },
    { day: "2026-12-07", followers: 112, posts: 1 },
  ];
  it("compares with the last count before the period", () => {
    expect(followerNumbers({ days, before: 90, status: null })).toEqual({ now: 112, gained: 22 });
  });
  it("else with the first day in the period", () => {
    expect(followerNumbers({ days, before: null, status: null })).toEqual({ now: 112, gained: 12 });
  });
  it("has no change with a single count", () => {
    expect(followerNumbers({ days: days.slice(0, 1), before: null, status: null })).toEqual({ now: 100, gained: null });
    expect(followerNumbers({ days: [], before: null, status: null })).toEqual({ now: null, gained: null });
  });
});

describe("followerScale", () => {
  it("wraps the counts in round numbers", () => {
    const s = followerScale([1203, 1215, 1230]);
    expect(s.min).toBeLessThanOrEqual(1203);
    expect(s.max).toBeGreaterThanOrEqual(1230);
    expect(s.max - s.min).toBeLessThanOrEqual(60);
  });
  it("leaves room when every day is the same", () => {
    const s = followerScale([500, 500]);
    expect(s.min).toBeLessThan(500);
    expect(s.max).toBeGreaterThan(500);
  });
  it("never goes below zero", () => {
    expect(followerScale([0, 2]).min).toBe(0);
  });
});

describe("pickInstagramAccount", () => {
  it("prefers @comedy_radar, else the first account", () => {
    const body = { data: [{ id: "111", username: "other" }, { id: "222", username: "comedy_radar" }] };
    expect(pickInstagramAccount(body, "comedy_radar")).toBe("222");
    expect(pickInstagramAccount({ data: [{ id: "333" }] }, "comedy_radar")).toBe("333");
  });
  it("gives null when nothing is shared", () => {
    expect(pickInstagramAccount({ data: [] }, "comedy_radar")).toBeNull();
    expect(pickInstagramAccount({ data: [{ id: "x1" }] }, "comedy_radar")).toBeNull();
    expect(pickInstagramAccount(null, "comedy_radar")).toBeNull();
  });
});

describe("isInstagramToken", () => {
  it("tells Instagram tokens from Facebook ones", () => {
    expect(isInstagramToken("IGAAabc")).toBe(true);
    expect(isInstagramToken("EAAabc")).toBe(false);
  });
});

describe("parseNewFollowers", () => {
  it("puts each value on the day before its end_time", () => {
    const body = { data: [{ name: "follower_count", period: "day", values: [
      { value: 3, end_time: "2026-12-05T08:00:00+0000" },
      { value: 5, end_time: "2026-12-06T08:00:00+0000" },
      { value: "x", end_time: "2026-12-07T08:00:00+0000" },
    ] }] };
    expect(parseNewFollowers(body)).toEqual([{ day: "2026-12-04", gained: 3 }, { day: "2026-12-05", gained: 5 }]);
    expect(parseNewFollowers({ error: {} })).toEqual([]);
  });
});

describe("rebuildFollowers", () => {
  it("counts back from today's number", () => {
    const gains = [{ day: "2026-12-04", gained: 3 }, { day: "2026-12-05", gained: 5 }, { day: "2026-12-06", gained: 2 }, { day: "2026-12-07", gained: 9 }];
    expect(rebuildFollowers(100, gains, "2026-12-07")).toEqual([
      { day: "2026-12-04", followers: 93 },
      { day: "2026-12-05", followers: 98 },
      { day: "2026-12-06", followers: 100 },
    ]);
  });
});
