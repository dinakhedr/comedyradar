import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { ShareCard, clip, logoWithoutBackground, shareTitleSize } from "./share-card";

/** Renders the real backup share image to a PNG (SOCIAL_OUT=dir saves them to look at). */
async function render(title: string, sub: string) {
  const root = process.cwd();
  const font = async (f: string) => {
    const b = await readFile(join(root, "assets/fonts", f));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  const svg = await readFile(join(root, "public/brand/logos/comedy-radar-horizontal-dark.svg"), "utf8");
  const logo = `data:image/svg+xml;base64,${Buffer.from(logoWithoutBackground(svg)).toString("base64")}`;
  const res = new ImageResponse(createElement(ShareCard, { title, sub, logo }), {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Luckiest Guy", data: await font("LuckiestGuy-Regular.ttf"), weight: 400, style: "normal" },
      { name: "Nunito", data: await font("Nunito-Bold.ttf"), weight: 700, style: "normal" },
      { name: "Lalezar", data: await font("Lalezar-Regular.ttf"), weight: 400, style: "normal" },
    ],
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (process.env.SOCIAL_OUT) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(join(process.env.SOCIAL_OUT, `share-${title.replace(/\W+/g, "-").slice(0, 40) || "arabic"}.png`), png);
  }
  return png;
}

const size = (png: Buffer) => ({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });

describe("Backup share image", () => {
  it.each([
    ["If it's live and it's funny, it's on the radar", "Stand-up comedy in Egypt, Egyptian comedians on tour and visiting comedians"],
    ["Room Art Space", "New Cairo, Egypt · Upcoming comedy shows"],
    ["Badr Nour", "Shows, tours and podcasts"],
    ["انا زي الفل", "Cairo, Egypt · Sat 6 Dec"],
    ["A very long show title that goes on and on and on for a while longer still", "Dubai, United Arab Emirates · Fri 12 Dec"],
  ])("draws %s at 1200 × 630", async (title, sub) => {
    const png = await render(title, sub);
    expect(size(png)).toEqual({ w: 1200, h: 630 });
  }, 30000);

  it("removes only the purple square behind the logo", () => {
    expect(logoWithoutBackground('<svg><rect width="495" height="230" rx="24" fill="#2B0B4F"/><rect x="1"/></svg>')).toBe('<svg><rect x="1"/></svg>');
  });

  it("shrinks long titles but keeps short names big", () => {
    expect(shareTitleSize("Badr Nour")).toBe(92);
    expect(shareTitleSize("If it's live and it's funny, it's on the radar")).toBeLessThan(92);
    expect(shareTitleSize("x".repeat(70))).toBeGreaterThanOrEqual(52);
  });

  it("shortens very long text with …", () => {
    expect(clip("abc def", 10)).toBe("abc def");
    expect(clip("a".repeat(20), 10)).toBe(`${"a".repeat(9)}…`);
  });
});
