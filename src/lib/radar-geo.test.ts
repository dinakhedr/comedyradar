import { describe, expect, it } from "vitest";
import { cityGeo, radarPoint } from "./radar-geo";

describe("radar-geo", () => {
  it("finds cities by name, whatever the case or dashes", () => {
    expect(cityGeo("Kuwait City")?.country).toBe("KW");
    expect(cityGeo("al-fidar")?.country).toBe("LB");
    expect(cityGeo("Atlantis")).toBeNull();
  });

  it("puts Beirut north-east of Cairo and Casablanca to the west", () => {
    const beirut = radarPoint(cityGeo("Beirut")!);
    expect(beirut.bearing).toBeGreaterThan(20);
    expect(beirut.bearing).toBeLessThan(60);
    expect(beirut.left).toBeGreaterThan(50);
    expect(beirut.top).toBeLessThan(50);
    const casa = radarPoint(cityGeo("Casablanca")!);
    expect(casa.left).toBeLessThan(20);
  });

  it("keeps far cities on the rim", () => {
    const la = radarPoint(cityGeo("Los Angeles")!);
    const r = Math.hypot(la.left - 50, la.top - 50);
    expect(r).toBeLessThanOrEqual((255 / 560) * 100 + 0.01);
  });
});
