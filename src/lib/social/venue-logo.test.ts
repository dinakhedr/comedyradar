import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";
import { VenueLogoImage } from "./venue-logo-image";
import { autoNameSize, cleanLogoText, NAME_SIZE_MAX, NAME_SIZE_MIN, parseNameSize, VENUE_LOGO_SIZE, venueLogoFileName, venueLogoLines } from "./venue-logo";

describe("venue logo text rules", () => {
  it("splits English names into capital lines of whole words", () => {
    expect(venueLogoLines("Al Anfoushy Theater", 100)).toEqual(["AL ANFOUSHY", "THEATER"]);
    expect(venueLogoLines("Al Manara International Conference Center", 90)).not.toContain("INTERNATIONA");
    expect(venueLogoLines("Boom Room", 150)).toEqual(["BOOM", "ROOM"]);
  });

  it("gives short names a bigger auto size than long ones", () => {
    expect(autoNameSize("Boom Room")).toBeGreaterThan(autoNameSize("Al Manara International Conference Center"));
    expect(autoNameSize("Al Manara International Conference Center")).toBeGreaterThanOrEqual(NAME_SIZE_MIN);
    expect(autoNameSize("")).toBeLessThanOrEqual(NAME_SIZE_MAX);
  });

  it("keeps the auto size inside the name box", () => {
    for (const n of ["Falaki Theatre", "Qatar National Convention Centre", "Ishbilia Theater and Art-Hub", "مسرح الأنفوشي"]) {
      const s = autoNameSize(n);
      const lines = venueLogoLines(n, s);
      expect(lines.length).toBeLessThanOrEqual(4);
      expect(lines.join(" ")).not.toContain("…");
    }
  });

  it("reads the size slider safely", () => {
    expect(parseNameSize(null)).toBeNull();
    expect(parseNameSize("")).toBeNull();
    expect(parseNameSize("abc")).toBeNull();
    expect(parseNameSize("10")).toBe(NAME_SIZE_MIN);
    expect(parseNameSize("999")).toBe(NAME_SIZE_MAX);
    expect(parseNameSize("101.4")).toBe(101);
  });

  it("cleans the text and makes a file name", () => {
    expect(cleanLogoText("  Boom   Room ", 80)).toBe("Boom Room");
    expect(cleanLogoText(null, 80)).toBe("");
    expect(cleanLogoText("x".repeat(100), 80)).toHaveLength(80);
    expect(venueLogoFileName("Emm & Demiane‘s")).toBe("emm-demiane-s-logo.png");
    expect(venueLogoFileName("Lycée Voltaire")).toBe("lycee-voltaire-logo.png");
    expect(venueLogoFileName("مسرح الأنفوشي")).toBe("venue-logo.png");
  });
});

/**
 * Renders the real template to a PNG and checks its size. SOCIAL_OUT=dir saves the PNGs.
 */
const root = process.cwd();
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const font = async (f: string) => ab(await readFile(join(root, "assets/fonts", f)));

async function render(file: string, name: string, city: string, size = autoNameSize(name)) {
  const res = new ImageResponse(createElement(VenueLogoImage, { name, city, size }), {
    ...VENUE_LOGO_SIZE,
    fonts: [
      { name: "Luckiest Guy", data: await font("LuckiestGuy-Regular.ttf"), weight: 400, style: "normal" },
      { name: "Nunito", data: await font("Nunito-ExtraBold.ttf"), weight: 800, style: "normal" },
      { name: "Lalezar", data: await font("Lalezar-Regular.ttf"), weight: 400, style: "normal" },
    ],
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (process.env.SOCIAL_OUT) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(join(process.env.SOCIAL_OUT, `venue-logo-${file}.png`), png);
  }
  return png;
}

describe("Venue logo image", () => {
  it.each([
    ["short", "Boom Room", "Cairo", undefined],
    ["reference", "Al Anfoushy Theater", "Alexandria", undefined],
    ["long", "Al Manara International Conference Center", "Cairo", undefined],
    ["arabic", "مسرح الأنفوشي", "Alexandria", undefined],
    ["smaller", "Falaki Theatre", "Cairo", 90],
    ["no-city", "Rawabet Art Space", "", undefined],
  ] as const)("renders %s as a 1080 × 1080 PNG", async (file, name, city, size) => {
    const png = await render(file, name, city, size);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBe(1080);
  }, 30_000);
});
