import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement } from "react";
import { ImageResponse } from "next/og";
import { describe, expect, it } from "vitest";
import { currentMonth, HIGHLIGHT_SIZE, highlightFileName, highlightName, highlightOf, highlightYears, MONTHS } from "./highlight";
import { HighlightImage } from "./highlight-image";

const q = (s: string) => new URLSearchParams(s);

describe("highlight covers", () => {
  it("reads the month and year, and refuses anything else", () => {
    expect(highlightOf(q("month=1&year=2027"))).toEqual({ month: 1, year: 2027 });
    for (const bad of ["", "month=0&year=2027", "month=13&year=2027", "month=1", "month=1&year=1999", "month=1&year=20277", "month=x&year=2027"]) expect(highlightOf(q(bad))).toBeNull();
  });

  it("opens on the month it is in Cairo", () => {
    expect(currentMonth(new Date("2026-12-31T23:00:00Z"))).toEqual({ month: 1, year: 2027 });
    expect(currentMonth(new Date("2026-12-31T20:00:00Z"))).toEqual({ month: 12, year: 2026 });
    expect(highlightYears(2026)).toEqual([2025, 2026, 2027, 2028]);
  });

  it("names the highlight and the file", () => {
    expect(highlightName({ month: 1, year: 2027 })).toBe("Jan 2027");
    expect(highlightFileName({ month: 12, year: 2026 })).toBe("comedy-radar-highlight-dec-2026.png");
  });

  // SOCIAL_OUT=dir saves the PNGs.
  it.each(MONTHS.map((m, i) => [m, i + 1] as const))("renders %s at 1080 × 1080", async (m, month) => {
    const b = await readFile(join(process.cwd(), "assets/fonts/LuckiestGuy-Regular.ttf"));
    const data = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    const res = new ImageResponse(createElement(HighlightImage, { month, year: 2026 + (month % 3) }), { ...HIGHLIGHT_SIZE, fonts: [{ name: "Luckiest Guy", data, weight: 400, style: "normal" }] });
    const png = Buffer.from(await res.arrayBuffer());
    if (process.env.SOCIAL_OUT) {
      const { writeFile } = await import("node:fs/promises");
      await writeFile(join(process.env.SOCIAL_OUT, `highlight-${m.toLowerCase()}.png`), png);
    }
    expect({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) }).toEqual({ w: 1080, h: 1080 });
  }, 30_000);
});
