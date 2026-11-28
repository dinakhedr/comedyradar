import { describe, expect, it } from "vitest";
import { buildSpotlight } from "./spotlight";

const show = (id: string, day: number) => ({
  id,
  starts_at: `2026-11-${String(day).padStart(2, "0")}T18:00:00Z`,
});

describe("buildSpotlight", () => {
  it("is empty when nothing is picked, even if shows exist", () => {
    expect(buildSpotlight({ placements: [], slots: 5 })).toEqual([]);
  });

  it("orders placements by priority then date", () => {
    const slides = buildSpotlight({
      placements: [
        { ...show("a", 29), priority: 0 },
        { ...show("b", 28), priority: 5 },
        { ...show("c", 27), priority: 0 },
      ],
      slots: 5,
    });
    expect(slides.map((s) => s.show.id)).toEqual(["b", "c", "a"]);
    expect(slides.every((s) => s.source === "placement")).toBe(true);
  });

  it("keeps at most the number of slides and no show twice", () => {
    const slides = buildSpotlight({
      placements: [
        { ...show("a", 27), priority: 3 },
        { ...show("a", 27), priority: 1 },
        { ...show("b", 28), priority: 2 },
        { ...show("c", 29), priority: 1 },
      ],
      slots: 2,
    });
    expect(slides.map((s) => s.show.id)).toEqual(["a", "b"]);
  });

  it("shows up to 10 slides when the Spotlight count is 10", () => {
    const placements = Array.from({ length: 12 }, (_, i) => ({ ...show(`s${i}`, i + 1), priority: 10 }));
    const slides = buildSpotlight({ placements, slots: 10 });
    expect(slides).toHaveLength(10);
    expect(slides[0].show.id).toBe("s0");
  });
});
