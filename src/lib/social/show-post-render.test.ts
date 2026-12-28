import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { SHOW_POST_SIZE, ShowPostImage, type ShowPostInput } from "./show-post-image";
import { imageSize, sizedFlagSvg } from "./show-post";

/**
 * Renders the real Show template to a PNG and checks its size, for the
 * cases in docs/social-templates.md: poster, no poster, long name, long
 * country, Arabic title, and flags for Egypt, Saudi Arabia, Jordan and Lebanon.
 * SOCIAL_OUT=dir saves the PNGs; SOCIAL_POSTER=/path/to.jpg uses a real poster.
 */
const root = process.cwd();
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const font = async (f: string) => ab(await readFile(join(root, "assets/fonts", f)));
const svg = async (p: string) => `data:image/svg+xml;base64,${(await readFile(join(root, p))).toString("base64")}`;

async function poster(): Promise<ShowPostInput["poster"]> {
  if (process.env.SOCIAL_POSTER) {
    const b = await readFile(process.env.SOCIAL_POSTER);
    return { src: `data:image/jpeg;base64,${b.toString("base64")}`, size: imageSize(b) };
  }
  const dot = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  return { src: `data:image/png;base64,${dot}`, size: imageSize(Buffer.from(dot, "base64")) };
}

async function render(file: string, input: Omit<ShowPostInput, "logo" | "flag" | "poster"> & { code: string; withPoster: boolean }) {
  const { code, withPoster, ...rest } = input;
  const res = new ImageResponse(
    createElement(ShowPostImage, {
      ...rest,
      poster: withPoster ? await poster() : null,
      flag: `data:image/svg+xml;base64,${Buffer.from(sizedFlagSvg(await readFile(join(root, `node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`), "utf8"))).toString("base64")}`,
      logo: await svg("public/brand/logos/comedy-radar-horizontal-dark.svg"),
    }),
    {
      ...SHOW_POST_SIZE,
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
    await writeFile(join(process.env.SOCIAL_OUT, `show-${file}.png`), png);
  }
  return png;
}

const base = { startsAt: "2026-12-03T18:00:00Z", venue: "Venue name", withPoster: true };

describe("Show image", () => {
  it.each<[string, Parameters<typeof render>[1]]>([
    ["reference", { ...base, name: "Taha Desouky", title: "Ana Zay Elfol Maly", city: "Riyadh", country: "Saudi Arabia", code: "SA" }],
    ["no-poster", { ...base, withPoster: false, name: "Taha Desouky", title: "Ana Zay Elfol Maly", city: "Cairo", country: "Egypt", code: "EG" }],
    ["long-name", { ...base, name: "Mohamed Abdel Rahman El Sayed", title: "A very long show title that should wrap onto a second line and then stop with an ellipsis", city: "Amman", country: "Jordan", code: "JO" }],
    ["arabic-title", { ...base, name: "Amgad El Shawshy", title: "أنا زي الفل.. مالي؟! عرض Taha في القاهرة 2026 مع ضيوف مفاجأة كتير جدا جدا جدا", venue: "مسرح مترو المدينة Hamra with a long venue name", city: "Beirut", country: "Lebanon", code: "LB" }],
    ["mixed-title", { ...base, name: "Ahmad Salem", title: "جمع سالم - Christmas Edition", venue: "Gramophone Stage", city: "Cairo", country: "Egypt", code: "EG" }],
    ["arabic-tour", { ...base, name: "Saleh El Nawawy", title: "محتوى صالح للاستخدام - الرياض", venue: "Global Theater", city: "Riyadh", country: "Saudi Arabia", code: "SA" }],
    ["area", { ...base, name: "Taha Desouky", title: "Ana zay el fol maly", venue: "The Theatre", area: "Sheikh Zayed", city: "Giza", country: "Egypt", code: "EG" }],
    ["long-venue", { ...base, name: "Mohamed Helmy", title: "Plus One Middle East Tour", venue: "Al Manara International Conference Center", area: "New Cairo", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club", { ...base, name: "Cairo Comedy Club", title: "No Pressure VOL.3", venue: "ROOM Art Space – Garden City", area: "Garden City", city: "Cairo", country: "Egypt", code: "EG" }],
    // Club shows (Dina, 2026-12-23): show, club, comedians; club big; and the tightest cases.
    ["club-show", { ...base, name: "آيس سبانخ لاتيه", title: "Konafa Comedy Night", people: ["Melad Tharwat", "Bishoy Joseph"], clubLine: true, startsAt: "2027-01-14T19:00:00Z", venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club-first", { ...base, name: "Konafa Comedy Night", title: "آيس سبانخ لاتيه", people: ["Melad Tharwat", "Bishoy Joseph"], startsAt: "2027-01-14T19:00:00Z", venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club-long", { ...base, name: "The Very Long Friday Night Comedy Special", title: "Cairo International Comedy Club", people: ["Ahmed Khairy", "Pola Samwel", "Abdelrahman Mohamed", "Sherihan Abdelaziz", "Walid Omar"], clubLine: true, freeEntry: true, venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club-many", { ...base, name: "No Pressure VOL.3", title: "Cairo Comedy Club", people: ["Ahmed Khairy", "Pola Samwel", "Abdelrahman Mohamed", "Sherihan Abdelaziz", "Walid Omar"], clubLine: true, venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club-first-long", { ...base, name: "Cairo International Comedy Club Nights", title: "A very long show title that should wrap onto a second line and then stop", people: ["Ahmed Khairy", "Pola Samwel", "Abdelrahman Mohamed"], freeEntry: true, venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    // The whole lineup, never "+N more" (Dina, 2026-12-28): her example, and 12 names in the tightest layout.
    ["club-six", { ...base, name: "Round #2 عالمطبخ", title: "Comedy Gang", people: ["Mariam El-syed", "Kawther Ezzat", "Maha Ahmed", "Denar Ehab", "Sherihan Abdelaziz", "Reem Nabil"], clubLine: true, startsAt: "2027-01-15T18:00:00Z", venue: "El Bab Art Hub", city: "Cairo", country: "Egypt", code: "EG" }],
    ["club-twelve", { ...base, name: "The Very Long Friday Night Comedy Special", title: "Cairo International Comedy Club", people: ["Ahmed Khairy", "Pola Samwel", "Abdelrahman Mohamed", "Sherihan Abdelaziz", "Walid Omar", "Mariam El-syed", "Kawther Ezzat", "Maha Ahmed", "Denar Ehab", "Reem Nabil", "Badr Nour", "Fekry Tarek"], clubLine: true, freeEntry: true, venue: "Soul Lounge", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG" }],
    ["equal-eight", { ...base, name: "Egyptian Standup Comedy Show", title: "", people: ["Ahmed Khairy", "Pola Samwel", "Abdelrahman Mohamed", "Sherihan Abdelaziz", "Walid Omar", "Mariam El-syed", "Kawther Ezzat", "Maha Ahmed"], venue: "SOL Sky Bar", area: "Umm Hurair", city: "Dubai", country: "United Arab Emirates", code: "AE" }],
    // "Show all comedians equally": the show name is the big line, the lineup the small one (Dina, 2026-12-01).
    ["equal-lineup", { ...base, name: "Egyptian Standup Comedy Show", title: "", people: ["Badr Nour", "Fekry Tarek", "Reem Nabil"], venue: "SOL Sky Bar", area: "Umm Hurair", city: "Dubai", country: "United Arab Emirates", code: "AE" }],
    // Free Entry: pink line under the venue (Dina, 2026-12-02, option C); with a long venue and an area.
    ["free-entrance", { ...base, name: "Eric Anthony", title: "Comedy Open Mic", venue: "Al Manara International Conference Center", area: "Maadi", city: "Cairo", country: "Egypt", code: "EG", freeEntry: true }],
    ["uae", { ...base, name: "Taha Desouky", title: "Let's Make It Personal", city: "Abu Dhabi", country: "United Arab Emirates", code: "AE" }],
  ])("renders %s at 1080 × 1350", async (file, input) => {
    const png = await render(file, input);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) }).toEqual({ w: 1080, h: 1350 });
  }, 30_000);
});
