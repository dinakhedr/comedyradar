/**
 * Venue logo (docs/social-templates.md, template 3): a square "ticket" image
 * for venues that have no logo of their own. Dina picked the straight yellow
 * ticket on pink (option B2, 2026-12-06). Pure layout rules, shared by the
 * image route and the admin page (so the size slider knows the auto size).
 */
import { hasArabic, wrapLines } from "./arabic";

export const VENUE_LOGO_SIZE = { width: 1080, height: 1080 } as const;

/** The ticket on the 1080 square (from the mockup, 6× the 180px tile). */
export const TICKET = { x: 86, y: 227, w: 908, h: 626, radius: 60, notch: 72 } as const;
/** The box the venue name sits in: inside the ticket, above the dashed line. */
export const NAME_BOX = { x: 204, y: 290, w: 672, h: 363 } as const;
/** The dashed line and the "★ CITY ★" line on the stub. */
export const STUB = { lineY: 690, cityY: 760 } as const;

/** Limits for the name size (px on the 1080 image), also the slider's range. */
export const NAME_SIZE_MIN = 40;
export const NAME_SIZE_MAX = 220;
/** The biggest the automatic size goes, so short names don't fill the whole ticket. */
const AUTO_MAX = 170;
const LINE_HEIGHT = 1.05;
const MAX_LINES = 4;
/** Lalezar letters (joined forms vary, so a little room is kept). */
const ARABIC_CHAR_WIDTH = 0.6;

/**
 * Widths of Luckiest Guy capitals, in em (read from the font file), so lines
 * break where they really fill the ticket. Other characters count as 0.65.
 */
const LUCKIEST: Record<string, number> = {"A": 0.63, "B": 0.59, "C": 0.51, "D": 0.58, "E": 0.48, "F": 0.49, "G": 0.63, "H": 0.63, "I": 0.30, "J": 0.51, "K": 0.61, "L": 0.45, "M": 0.79, "N": 0.70, "O": 0.64, "P": 0.60, "Q": 0.69, "R": 0.61, "S": 0.53, "T": 0.54, "U": 0.62, "V": 0.61, "W": 0.91, "X": 0.59, "Y": 0.61, "Z": 0.49, "0": 0.63, "1": 0.39, "2": 0.51, "3": 0.53, "4": 0.54, "5": 0.53, "6": 0.57, "7": 0.51, "8": 0.57, "9": 0.56, " ": 0.20, "&": 0.63, "-": 0.38, ".": 0.22, ",": 0.22, "'": 0.23, "’": 0.21, "‘": 0.22, "(": 0.39, ")": 0.38, "!": 0.28, "?": 0.55, "/": 0.50, ":": 0.25};
/** Kept free on each line, for the letters' outlines. */
const SAFETY = 0.96;

/** Width of English text in Luckiest Guy capitals, in px. */
export function textWidth(text: string, size: number): number {
  let em = 0;
  for (const c of text.toUpperCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")) em += LUCKIEST[c] ?? 0.65;
  return em * size;
}

/** Whole words per line, filling the name box width; a word too long for a line stays on its own line. */
function wrapEnglish(text: string, size: number): string[] {
  const max = NAME_BOX.w * SAFETY;
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ").filter(Boolean)) {
    const next = line ? `${line} ${w}` : w;
    if (!line || textWidth(next, size) <= max) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function layout(name: string, size: number): { lines: string[]; widest: number } {
  if (hasArabic(name)) {
    const lines = wrapLines(name, NAME_BOX.w, size, ARABIC_CHAR_WIDTH, 99);
    return { lines, widest: Math.max(0, ...name.split(" ").map((w) => [...w].length * ARABIC_CHAR_WIDTH * size)) };
  }
  const lines = wrapEnglish(name.toUpperCase(), size);
  return { lines, widest: Math.max(0, ...lines.map((l) => textWidth(l, size))) };
}

/**
 * The name split into lines for a font size: whole words, as many as fit the
 * name box width, at most 4 lines (a longer name ends with "…": make the
 * text smaller). English names are drawn in capitals.
 */
export function venueLogoLines(name: string, size: number): string[] {
  const { lines } = layout(name, size);
  if (lines.length <= MAX_LINES) return lines;
  const kept = lines.slice(0, MAX_LINES);
  kept[MAX_LINES - 1] = `${kept[MAX_LINES - 1]}…`;
  return kept;
}

/** True when the whole name fits the box at this size (no word wider than the box, at most 4 lines). */
function fits(name: string, size: number): boolean {
  const { lines, widest } = layout(name, size);
  return lines.length <= MAX_LINES && widest <= NAME_BOX.w * SAFETY && lines.length * size * LINE_HEIGHT <= NAME_BOX.h;
}

/** The biggest size (up to 170px) at which the whole name fits the ticket. */
export function autoNameSize(name: string): number {
  if (!name.trim()) return AUTO_MAX;
  for (let s = AUTO_MAX; s > NAME_SIZE_MIN; s -= 2) if (fits(name, s)) return s;
  return NAME_SIZE_MIN;
}

export const VENUE_NAME_MAX = 80;
export const VENUE_CITY_MAX = 40;

/** Tidy text from the form or the address: one line, no extra spaces, length capped. */
export function cleanLogoText(v: string | null | undefined, max: number): string {
  return [...(v ?? "").replace(/\s+/g, " ").trim()].slice(0, max).join("");
}

/** A size from the slider (?size=), kept inside the limits; null when missing or not a number. */
export function parseNameSize(v: string | null | undefined): number | null {
  if (v == null || v.trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.min(NAME_SIZE_MAX, Math.max(NAME_SIZE_MIN, n)));
}

export const lineHeightFor = (size: number) => Math.round(size * LINE_HEIGHT);

/** "al-anfoushy-theater-logo.png" (Arabic or empty names: "venue-logo.png"). */
export function venueLogoFileName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug ? `${slug}-logo.png` : "venue-logo.png";
}
