import { afterEach, describe, expect, it, vi } from "vitest";
import { isStorageImage, resized, responsive } from "./image-url";

const BASE = "https://abc123.supabase.co";
const POSTER = `${BASE}/storage/v1/object/public/posters/comedian/1/wide-1700000000000.jpg`;

afterEach(() => vi.unstubAllEnvs());

describe("image-url", () => {
  it("resizes only public Supabase Storage pictures", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
    expect(isStorageImage(POSTER)).toBe(true);
    expect(isStorageImage("/brand/logo.svg")).toBe(false);
    expect(isStorageImage("blob:http://x/1")).toBe(false);
    expect(isStorageImage("https://other.supabase.co/storage/v1/object/public/a.jpg")).toBe(false);
    expect(isStorageImage(null)).toBe(false);
  });

  it("builds a Vercel resize address", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
    expect(resized(POSTER, 384)).toBe(`/_next/image?url=${encodeURIComponent(POSTER)}&w=384&q=75`);
    expect(resized("/flags/eg.svg", 96)).toBe("/flags/eg.svg");
  });

  it("gives a srcset from small to big", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
    const p = responsive(POSTER, "100vw");
    expect(p.srcSet?.split(", ").map((s) => s.split(" ")[1])).toEqual(["640w", "828w", "1200w", "1920w"]);
    expect(p.sizes).toBe("100vw");
    expect(responsive("/x.png", "100vw")).toEqual({ src: "/x.png" });
  });

  it("falls back to the supabase.co shape without a project address", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(isStorageImage(POSTER)).toBe(true);
  });
});
