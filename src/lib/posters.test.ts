import { describe, expect, it } from "vitest";
import { hasPoster, missingPosters, pickPosters, posterAfterSave, posterFits, postersNeeded, tallPosterFits, shrinkTo, WIDE_MISSING } from "./posters";

describe("pickPosters", () => {
  it("uses each poster in its place when both are there", () => {
    expect(pickPosters({ poster_url: "w", poster_tall_url: "t" })).toEqual({ wide: "w", tall: "t" });
  });
  it("uses the only poster for both", () => {
    expect(pickPosters({ poster_url: "w", poster_tall_url: null })).toEqual({ wide: "w", tall: "w" });
    expect(pickPosters({ poster_url: null, poster_tall_url: "t" })).toEqual({ wide: "t", tall: "t" });
  });
  it("gives nothing when there is no poster", () => {
    expect(pickPosters({ poster_url: null, poster_tall_url: null })).toEqual({ wide: null, tall: null });
    expect(pickPosters(null)).toEqual({ wide: null, tall: null });
  });
  it("a tour date without its own posters uses the tour's", () => {
    expect(pickPosters({ poster_url: null, poster_tall_url: null }, { poster_url: "tw", poster_tall_url: "tt" })).toEqual({ wide: "tw", tall: "tt" });
  });
  it("a tour date with any poster of its own keeps its own", () => {
    expect(pickPosters({ poster_url: "w", poster_tall_url: null }, { poster_url: "tw", poster_tall_url: "tt" })).toEqual({ wide: "w", tall: "w" });
    expect(pickPosters({ poster_url: null, poster_tall_url: "t" }, { poster_url: "tw", poster_tall_url: null })).toEqual({ wide: "t", tall: "t" });
  });
  it("treats blank addresses as no poster", () => {
    expect(pickPosters({ poster_url: " ", poster_tall_url: "" }, { poster_url: "tw" })).toEqual({ wide: "tw", tall: "tw" });
    expect(hasPoster({ poster_url: "", poster_tall_url: null })).toBe(false);
    expect(hasPoster({ poster_tall_url: "t" })).toBe(true);
  });
});

describe("shrinkTo", () => {
  it("keeps small posters as they are", () => {
    expect(shrinkTo(1920, 1080, 500_000)).toBeNull();
    expect(shrinkTo(1080, 1350, 220_000)).toBeNull();
  });
  it("shrinks big posters to 2000 px on the long side", () => {
    expect(shrinkTo(4000, 2250, 3_000_000)).toEqual({ width: 2000, height: 1125 });
    expect(shrinkTo(2160, 2700, 2_000_000)).toEqual({ width: 1600, height: 2000 });
  });
  it("re-saves a heavy file even when its size in pixels is fine", () => {
    expect(shrinkTo(1920, 1080, 2_500_000)).toEqual({ width: 1920, height: 1080 });
  });
});

describe("posterFits", () => {
  it("wide posters fill the box", () => {
    expect(posterFits(1920, 1080)).toBe(true);
    expect(posterFits(1024, 510)).toBe(true);
  });
  it("tall and square posters are shown whole", () => {
    expect(posterFits(1080, 1350)).toBe(false);
    expect(posterFits(1080, 1080)).toBe(false);
    expect(posterFits(100, 0)).toBe(false);
  });
});

describe("tallPosterFits", () => {
  it("fills a tall phone thumbnail with a tall poster (3:4 and 4:5)", () => {
    expect(tallPosterFits(896, 1200)).toBe(true);
    expect(tallPosterFits(1080, 1350)).toBe(true);
  });
  it("shows wide and square posters whole", () => {
    expect(tallPosterFits(1376, 768)).toBe(false);
    expect(tallPosterFits(1000, 1000)).toBe(false);
    expect(tallPosterFits(100, 0)).toBe(false);
  });
});

describe("required posters (Dina, 2026-12-20)", () => {
  it("are needed when publishing, not for a draft", () => {
    expect(postersNeeded({ admin: false, intent: "publish", status: "", onTour: false })).toBe(true);
    expect(postersNeeded({ admin: false, intent: "draft", status: "", onTour: false })).toBe(false);
  });
  it("follow the status the super admin picks", () => {
    expect(postersNeeded({ admin: true, intent: "", status: "published", onTour: false })).toBe(true);
    expect(postersNeeded({ admin: true, intent: "", status: "draft", onTour: false })).toBe(false);
  });
  it("are not needed for a tour date, which uses the tour's posters", () => {
    expect(postersNeeded({ admin: false, intent: "publish", status: "", onTour: true })).toBe(false);
  });
  it("name each missing poster with its size", () => {
    expect(missingPosters({ wide: true, tall: true })).toEqual({});
    expect(missingPosters({ wide: false, tall: true })).toEqual({ poster: WIDE_MISSING });
    expect(missingPosters({ wide: true, tall: false }).poster_tall).toContain("896 × 1200 px");
  });
  it("count a kept poster unless it was removed", () => {
    expect(posterAfterSave(null, false, "https://x/p.jpg")).toBe(true);
    expect(posterAfterSave(null, true, "https://x/p.jpg")).toBe(false);
    expect(posterAfterSave(null, false, null, "https://x/copy.jpg")).toBe(true);
    expect(posterAfterSave(new Blob(["x"]), true)).toBe(true);
    expect(posterAfterSave(null, false, "", null)).toBe(false);
  });
});
