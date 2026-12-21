import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { logoWithoutBackground } from "./share-card";
import { imageSize, sizedFlagSvg } from "./show-post";
import { TourPostImage, type TourPostInput } from "./tour-post-image";
import { TOUR_DESIGNS, TOUR_MAX_DATES, TOUR_POST_SIZE, type TourPostDate } from "./tour-post";

/**
 * Renders the three tour designs to real PNGs: few, many and the most dates,
 * long and Arabic names, no photo. SOCIAL_OUT=dir saves them; SOCIAL_POSTER=/path/to.jpg uses a real photo.
 */
const root = process.cwd();
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const font = async (f: string) => ab(await readFile(join(root, "assets/fonts", f)));

const US = ["Tampa", "Miami", "Orlando", "Jacksonville", "Dallas", "Austin", "Houston", "Tempe", "Irvine", "Los Angeles", "Portland", "Seattle", "Minneapolis", "Kansas City", "Chicago", "Denver", "San Francisco", "Philadelphia", "Charlotte", "Atlanta", "Raleigh", "Boston", "New York", "Washington"];
const usDates = (n: number): TourPostDate[] =>
  US.slice(0, n).map((city, i) => ({ id: `d${i}`, startsAt: new Date(Date.UTC(2027, 1, 10 + i * 2, 18)).toISOString(), city, country: "United States", countryCode: "US", soldOut: false }));
const MIXED: TourPostDate[] = (
  [["Amman", "Jordan", "JO"], ["Beirut", "Lebanon", "LB"], ["Abu Dhabi", "United Arab Emirates", "AE"], ["Sharm El Sheikh", "Egypt", "EG"], ["6th of October City", "Egypt", "EG"]] as const
).map(([city, country, countryCode], i) => ({ id: `m${i}`, startsAt: new Date(Date.UTC(2027, 0, 14 + i * 7, 18)).toISOString(), city, country, countryCode, soldOut: false }));

async function render(file: string, input: Pick<TourPostInput, "design" | "name" | "tour" | "dates" | "photoFrame"> & { noPhoto?: boolean }) {
  const { noPhoto, ...rest } = input;
  const flags: Record<string, string> = {};
  for (const c of new Set(input.dates.map((d) => d.countryCode)))
    flags[c] = `data:image/svg+xml;base64,${Buffer.from(sizedFlagSvg(await readFile(join(root, `node_modules/flag-icons/flags/4x3/${c.toLowerCase()}.svg`), "utf8"))).toString("base64")}`;
  const real = process.env.SOCIAL_POSTER;
  const bytes = real ? await readFile(real) : Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const res = new ImageResponse(
    createElement(TourPostImage, {
      ...rest,
      flags,
      photo: noPhoto ? null : { src: `data:image/${real ? "jpeg" : "png"};base64,${bytes.toString("base64")}`, size: imageSize(bytes) },
      logo: `data:image/svg+xml;base64,${Buffer.from(logoWithoutBackground(await readFile(join(root, "public/brand/logos/comedy-radar-horizontal-dark.svg"), "utf8"))).toString("base64")}`,
    }),
    {
      ...TOUR_POST_SIZE,
      fonts: [
        { name: "Luckiest Guy", data: await font("LuckiestGuy-Regular.ttf"), weight: 400, style: "normal" },
        { name: "Nunito", data: await font("Nunito-Bold.ttf"), weight: 700, style: "normal" },
        { name: "Nunito", data: await font("Nunito-ExtraBold.ttf"), weight: 800, style: "normal" },
        { name: "Lalezar", data: await font("Lalezar-Regular.ttf"), weight: 400, style: "normal" },
      ],
    },
  );
  const png = Buffer.from(await res.arrayBuffer());
  if (process.env.SOCIAL_OUT) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(join(process.env.SOCIAL_OUT, `tour-${input.design}-${file}.png`), png);
  }
  return png;
}

const john = { name: "John Achkar", tour: "Feena Nehke? US Tour" };
const CASES: [string, Omit<Parameters<typeof render>[1], "design">][] = [
  ["01", { ...john, dates: usDates(1) }],
  ["06", { ...john, dates: usDates(6) }],
  ["12", { ...john, dates: usDates(12) }],
  ["max", { ...john, dates: usDates(TOUR_MAX_DATES) }],
  ["long", { name: "Mohamed Abdel Rahman El Sayed", tour: "A very long tour name that goes on and on around the whole wide world", dates: MIXED, photoFrame: false }],
  ["arabic", { name: "Cairo Comedy Club", tour: "محتوى صالح للاستخدام - Tour 2027", dates: MIXED.slice(0, 4), noPhoto: true }],
];

describe("Tour image", () => {
  it.each(TOUR_DESIGNS.flatMap((d) => CASES.map(([file, input]) => [d.value, file, input] as const)))("renders design %s with %s at 1080 × 1350", async (design, file, input) => {
    const png = await render(file, { ...input, design });
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) }).toEqual({ w: 1080, h: 1350 });
  }, 30_000);
});
