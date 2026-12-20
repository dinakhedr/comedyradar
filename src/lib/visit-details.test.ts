import { describe, expect, it } from "vitest";
import { deviceOf, ipOf, placeOf, sourceOf, visitHints } from "./visit-details";

const h = (o: Record<string, string>) => new Headers(o);
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const IG = `${IPHONE} Instagram 300.0.0.0`;
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36";

describe("sourceOf", () => {
  it("uses the utm_source tag first", () => {
    expect(sourceOf("https://www.google.com/", "ig", MAC, null)).toBe("instagram");
    expect(sourceOf(null, "whatsapp", MAC, null)).toBe("whatsapp");
    expect(sourceOf(null, "facebook", MAC, null)).toBe("facebook");
  });
  it("spots the Instagram and Facebook in-app browsers without a referrer", () => {
    expect(sourceOf("", null, IG, null)).toBe("instagram");
    expect(sourceOf("", null, `${IPHONE} [FBAN/FBIOS;FBAV/400]`, null)).toBe("facebook");
  });
  it("reads the referring site", () => {
    expect(sourceOf("https://l.instagram.com/?u=x", null, MAC, null)).toBe("instagram");
    expect(sourceOf("https://m.facebook.com/", null, MAC, null)).toBe("facebook");
    expect(sourceOf("https://www.google.com.eg/", null, MAC, null)).toBe("google");
    expect(sourceOf("https://web.whatsapp.com/", null, MAC, null)).toBe("whatsapp");
    expect(sourceOf("https://t.co/abc", null, MAC, null)).toBe("x");
    expect(sourceOf("https://www.bing.com/search?q=x", null, MAC, null)).toBe("other_search");
    expect(sourceOf("https://ticketsmarche.com/", null, MAC, null)).toBe("other_site");
  });
  it("counts moves inside the site and no referrer as direct", () => {
    expect(sourceOf("https://comedyradarnetwork.vercel.app/shows", null, MAC, null)).toBe("comedy_radar");
    expect(sourceOf("https://www.comedyradar.net/shows", null, MAC, null)).toBe("comedy_radar");
    expect(sourceOf("https://comedyradar.net/", null, MAC, null)).toBe("comedy_radar");
    expect(sourceOf("https://preview-x.vercel.app/", null, MAC, "preview-x.vercel.app")).toBe("comedy_radar");
    expect(sourceOf("", null, MAC, null)).toBe("direct");
    expect(sourceOf("not a url", null, MAC, null)).toBe("direct");
  });
  it("does not mistake look-alike sites", () => {
    expect(sourceOf("https://notinstagram.com/", null, MAC, null)).toBe("other_site");
  });
});

describe("deviceOf", () => {
  it("tells phones, tablets and computers apart", () => {
    expect(deviceOf(IPHONE)).toBe("phone");
    expect(deviceOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari")).toBe("phone");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe("tablet");
    expect(deviceOf("Mozilla/5.0 (Linux; Android 13; SM-X200) Safari")).toBe("tablet");
    expect(deviceOf(MAC)).toBe("computer");
    expect(deviceOf(null)).toBe("computer");
  });
});

describe("placeOf and ipOf", () => {
  it("reads Vercel's location headers", () => {
    expect(placeOf(h({ "x-vercel-ip-country": "eg", "x-vercel-ip-city": "New%20Cairo" }))).toEqual({
      country: "EG",
      city: "New Cairo",
    });
    expect(placeOf(h({}))).toEqual({ country: null, city: null });
    expect(placeOf(h({ "x-vercel-ip-country": "EGY" })).country).toBeNull();
  });
  it("takes the first forwarded address", () => {
    expect(ipOf(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(ipOf(h({}))).toBeNull();
  });
});

describe("visitHints", () => {
  it("keeps short strings only", () => {
    expect(visitHints({ ref: "https://a.com", utm: "ig" })).toEqual({ ref: "https://a.com", utm: "ig" });
    expect(visitHints({ ref: 5 })).toEqual({ ref: null, utm: null });
    expect(visitHints(null)).toEqual({ ref: null, utm: null });
  });
});
