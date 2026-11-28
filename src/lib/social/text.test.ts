import { describe, expect, it } from "vitest";
import { cleanFirstName, DEFAULT_FRAME, featureCaption, instagramHandle, estimateWidth, featureFileName, fitFontSize, photoFrameOf, photoPlacement, possessive, splitName } from "./text";
import { featureLayout } from "./comedian-feature";

describe("splitName", () => {
  it("takes the first word, the rest is the last name", () => {
    expect(splitName("Taha Desouky")).toEqual({ first: "Taha", last: "Desouky" });
    expect(splitName("  Mohamed  Abdel Rahman El Sayed ")).toEqual({ first: "Mohamed", last: "Abdel Rahman El Sayed" });
    expect(splitName("Cardi")).toEqual({ first: "Cardi", last: "" });
  });
  it("uses the first name override when given", () => {
    expect(splitName("Mohamed Abdel Rahman", "Hamo")).toEqual({ first: "Hamo", last: "Abdel Rahman" });
    expect(splitName("Taha Desouky", "   ")).toEqual({ first: "Taha", last: "Desouky" });
  });
});

describe("possessive", () => {
  it("adds 's, or only ' after an s", () => {
    expect(possessive("Taha")).toBe("Taha's");
    expect(possessive("Abbas")).toBe("Abbas'");
    expect(possessive("ABBAS")).toBe("ABBAS'");
  });
});

describe("fitFontSize", () => {
  it("keeps the biggest size when everything fits", () => {
    expect(fitFontSize(["Taha", "Desouky"], 104, 72, 936)).toBe(104);
  });
  it("shrinks both lines for a long line, never below the minimum", () => {
    const size = fitFontSize(["Ahmed", "Abdelrahman Elsayed"], 104, 72, 936);
    expect(size).toBeLessThan(104);
    expect(size).toBeGreaterThanOrEqual(72);
    expect(estimateWidth("Abdelrahman Elsayed", size)).toBeLessThanOrEqual(936);
    expect(fitFontSize(["Mohamed", "Abdel Rahman El Sayed Mostafa"], 104, 72, 936)).toBe(72);
  });
});

describe("featureLayout", () => {
  it("builds the CTA and shrinks a long first line", () => {
    expect(featureLayout("Taha Desouky").ctaLine1).toBe("Find Taha's shows");
    expect(featureLayout("Abbas Ahmed").ctaLine1).toBe("Find Abbas' shows");
    expect(featureLayout("Taha Desouky").ctaSize).toBe(58);
    const long = featureLayout("Abdelrahmanelsayed Ali");
    expect(long.ctaSize).toBeLessThan(58);
    expect(long.ctaSize).toBeGreaterThanOrEqual(44);
  });
});

describe("cleanFirstName and featureFileName", () => {
  it("cleans input", () => {
    expect(cleanFirstName(" Ta\nha ")).toBe("Ta ha");
    expect(cleanFirstName(null)).toBe("");
    expect(cleanFirstName("x".repeat(60))).toHaveLength(40);
    expect(featureFileName("taha-desouky")).toBe("comedy-radar-taha-desouky-feature.png");
    expect(featureFileName('a"b/c')).toBe("comedy-radar-a-b-c-feature.png");
  });
});

describe("photo framing", () => {
  const sp = (o: Record<string, string>) => new URLSearchParams(o);
  it("reads zoom and focus point, with safe limits", () => {
    expect(photoFrameOf(sp({}))).toEqual(DEFAULT_FRAME);
    expect(photoFrameOf(sp({ zoom: "2.25", x: "40", y: "5" }))).toEqual({ zoom: 2.25, x: 40, y: 5 });
    expect(photoFrameOf(sp({ zoom: "9", x: "-3", y: "abc" }))).toEqual({ zoom: 3, x: 0, y: DEFAULT_FRAME.y });
  });
  it("places the zoomed photo inside the circle", () => {
    expect(photoPlacement(348, { zoom: 1, x: 50, y: 50 })).toEqual({ size: 348, left: -0, top: -0 });
    expect(photoPlacement(348, { zoom: 2, x: 0, y: 100 })).toEqual({ size: 696, left: -0, top: -348 });
    expect(photoPlacement(348, { zoom: 2, x: 50, y: 50 })).toEqual({ size: 696, left: -174, top: -174 });
  });
});

describe("featureCaption", () => {
  it("fills the template with the name, possessive, handle and tag", () => {
    expect(featureCaption({ name: "Taha Desouky", instagram_url: "https://www.instagram.com/taha.desouky/" })).toBe(
      [
        "Taha Desouky is on the radar 📡",
        "",
        "Every upcoming show, date and venue for Taha, all in one place. New dates are added as soon as they're announced.",
        "",
        "🔗 Find Taha's shows: link in bio",
        "📸 Follow @taha.desouky",
        "",
        "#standupcomedy #comedyradar #TahaDesouky",
      ].join("\n"),
    );
  });
  it("leaves out the handle line when there is no Instagram, and uses the first name field", () => {
    const c = featureCaption({ name: "Abbas el-Sayed", instagram_url: null }, "Abbas");
    expect(c).toContain("🔗 Find Abbas' shows: link in bio\n\n#standupcomedy");
    expect(c).not.toContain("📸");
    expect(c.endsWith("#AbbasElSayed")).toBe(true);
  });
  it("reads handles", () => {
    expect(instagramHandle("@ahmed_amin")).toBe("@ahmed_amin");
    expect(instagramHandle("instagram.com/p/xyz")).toBe(null);
    expect(instagramHandle("")).toBe(null);
  });
});
