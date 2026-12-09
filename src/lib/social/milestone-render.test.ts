import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { MilestoneImage } from "./milestone-image";
import { MILESTONE_SIZE, type MilestoneType } from "./milestone";

/** Renders the real milestone templates to PNG (SOCIAL_OUT=dir to save them). */
async function render(type: MilestoneType, number: string, cities?: string) {
  const root = process.cwd();
  const font = async (f: string) => {
    const b = await readFile(join(root, "assets/fonts", f));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  const logo = `data:image/svg+xml;base64,${(await readFile(join(root, "public/brand/logos/comedy-radar-horizontal-dark.svg"))).toString("base64")}`;
  const res = new ImageResponse(createElement(MilestoneImage, { type, number, cities, logo }), {
    ...MILESTONE_SIZE,
    fonts: [
      { name: "Luckiest Guy", data: await font("LuckiestGuy-Regular.ttf"), weight: 400, style: "normal" },
      { name: "Nunito", data: await font("Nunito-ExtraBold.ttf"), weight: 800, style: "normal" },
    ],
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (process.env.SOCIAL_OUT) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(join(process.env.SOCIAL_OUT, `milestone-${type}-${number.replace(/\W+/g, "_")}.png`), png);
  }
  return png;
}

const size = (png: Buffer) => ({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });

describe("Milestone images", () => {
  it.each<[MilestoneType, string, string | undefined]>([
    ["comedians", "110", undefined],
    ["groups", "16", undefined],
    ["shows", "102", undefined],
    ["venues", "52", "23"],
    ["comedians", "1,000+", undefined],
    ["groups", "100+", undefined],
    ["shows", "10K+", undefined],
    ["shows", "100", undefined],
    ["venues", "1", "1"],
  ])("renders %s %s at 1080 × 1350", async (type, number, cities) => {
    const png = await render(type, number, cities);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(size(png)).toEqual({ w: 1080, h: 1350 });
  }, 30_000);
});
