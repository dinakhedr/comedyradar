import { describe, expect, it } from "vitest";
import { PAGE_CACHE, clockCacheLife, secondsToCairoMidnight } from "./page-cache-life";

describe("secondsToCairoMidnight", () => {
  it("counts to Cairo midnight, not UTC midnight", () => {
    // 21:00 UTC on 16 Dec = 23:00 in Cairo (UTC+2): one hour left.
    expect(secondsToCairoMidnight(new Date("2026-12-16T21:00:00Z"))).toBe(3600);
    // 22:00 UTC = 00:00 Cairo on the 17th: a whole day to the next one.
    expect(secondsToCairoMidnight(new Date("2026-12-16T22:00:00Z"))).toBe(86400);
  });
  it("crosses month and year ends", () => {
    expect(secondsToCairoMidnight(new Date("2026-12-31T21:30:00Z"))).toBe(1800);
  });
});

describe("clockCacheLife", () => {
  it("keeps a page an hour during the day", () => {
    expect(clockCacheLife(new Date("2026-12-16T10:00:00Z"))).toEqual(PAGE_CACHE);
  });
  it("never lets a page live past Cairo midnight", () => {
    // 23:40 in Cairo: 20 minutes left, and the copy fully expires then.
    expect(clockCacheLife(new Date("2026-12-16T21:40:00Z"))).toEqual({ stale: 300, revalidate: 1200, expire: 1200 });
    expect(clockCacheLife(new Date("2026-12-16T21:59:00Z"))).toEqual({ stale: 60, revalidate: 60, expire: 60 });
  });
});
