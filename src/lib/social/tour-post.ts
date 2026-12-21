/**
 * Tour announcement post (docs/social-templates.md, template 5): which dates
 * count, the text sizes of the three designs, file name and caption. Pure
 * functions, tested in tour-post.test.ts and shared by the admin tab and the image route.
 */
import { instagramHandle, nameTag, splitName } from "./text";
import { DEFAULT_TIME_ZONE, PUBLIC_STATUSES, showDateParts, type PosterFrame } from "./show-post";
import { hasArabic } from "./arabic";

export const TOUR_POST_SIZE = { width: 1080, height: 1350 } as const;

export type TourDesign = "a" | "b" | "c";
/** Dina wants all three live to compare them (2026-12-21). */
export const TOUR_DESIGNS: { value: TourDesign; label: string }[] = [
  { value: "a", label: "A. Date tickets" },
  { value: "b", label: "B. Big ticket" },
  { value: "c", label: "C. Big photo" },
];
export const isTourDesign = (v: string | null | undefined): v is TourDesign => TOUR_DESIGNS.some((d) => d.value === v);

/** The smallest text that is still readable on a phone fits this many dates. */
export const TOUR_MAX_DATES = 24;

/** The photo starts a little above the middle, where the face usually is. */
export const DEFAULT_TOUR_FRAME: PosterFrame = { zoom: 1, x: 50, y: 15 };

type Place = { name: string; countries: { code: string; name: string } | null } | null;
type RawAct = { id: string; name: string; slug: string; photo_url: string | null; instagram_url: string | null };

/** The columns the picker and the image route read (one query shape for both). */
export const TOUR_POST_SELECT =
  "id, slug, name, comedians(id, name, slug, photo_url, instagram_url), comedy_groups(id, name, slug, photo_url, instagram_url), " +
  "shows(id, starts_at, status, venues!shows_venue_id_fkey(cities(name, countries(code, name))), cities(name, countries(code, name)))";

export type RawTourPost = {
  id: string;
  slug: string;
  name: string;
  comedians: RawAct | null;
  comedy_groups: RawAct | null;
  shows: { id: string; starts_at: string; status: string; venues: { cities: Place } | null; cities: Place }[] | null;
};

export type TourPostDate = {
  /** The id of the (first) show of that day in that city. */
  id: string;
  startsAt: string;
  city: string;
  country: string;
  /** ISO 3166-1 alpha-2, upper case. */
  countryCode: string;
  /** Every show of that day in that city is sold out. */
  soldOut: boolean;
};

export type TourPost = {
  id: string;
  slug: string;
  name: string;
  performer: RawAct & { kind: "comedian" | "group" };
  dates: TourPostDate[];
};

/**
 * A tour with its upcoming dates, soonest first, or null when it has none. Only
 * shows people can see on the site count. Two shows on the same day in the same
 * city are one date.
 */
export function toTourPost(t: RawTourPost, now: number): TourPost | null {
  const act = t.comedians ?? t.comedy_groups;
  if (!act) return null;
  const byDay = new Map<string, TourPostDate>();
  const shows = (t.shows ?? [])
    .filter((s) => (PUBLIC_STATUSES as readonly string[]).includes(s.status) && new Date(s.starts_at).getTime() >= now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.id.localeCompare(b.id));
  for (const s of shows) {
    const place = s.venues?.cities ?? s.cities;
    const city = (place?.name ?? "").trim();
    const country = (place?.countries?.name ?? "").trim();
    const soldOut = s.status === "sold_out";
    const key = `${showDateParts(s.starts_at, DEFAULT_TIME_ZONE).ymd}|${city}|${country}`;
    const seen = byDay.get(key);
    if (seen) seen.soldOut &&= soldOut;
    else byDay.set(key, { id: s.id, startsAt: s.starts_at, city: city || country, country: city ? country : "", countryCode: (place?.countries?.code ?? "").trim().toUpperCase(), soldOut });
  }
  if (byDay.size === 0) return null;
  return { id: t.id, slug: t.slug, name: t.name.replace(/\s+/g, " ").trim(), performer: { ...act, kind: t.comedians ? "comedian" : "group" }, dates: [...byDay.values()] };
}

/** "12 dates · 3 countries" */
export function tourSummary(dates: TourPostDate[]): string {
  const n = new Set(dates.map((d) => d.countryCode).filter(Boolean)).size;
  const s = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;
  return [s(dates.length, "date", "dates"), ...(n ? [s(n, "country", "countries")] : [])].join(" · ");
}

/** Luckiest Guy advance widths (per 1px of font size), measured from assets/fonts/LuckiestGuy-Regular.ttf. */
const GLYPH: Record<string, number> = {
  A: 0.626, B: 0.594, C: 0.515, D: 0.583, E: 0.479, F: 0.487, G: 0.626, H: 0.626, I: 0.297, J: 0.51, K: 0.614, L: 0.452, M: 0.791,
  N: 0.704, O: 0.638, P: 0.596, Q: 0.691, R: 0.606, S: 0.531, T: 0.543, U: 0.623, V: 0.613, W: 0.908, X: 0.588, Y: 0.607, Z: 0.487,
  0: 0.633, 1: 0.388, 2: 0.509, 3: 0.528, 4: 0.539, 5: 0.531, 6: 0.573, 7: 0.506, 8: 0.571, 9: 0.555,
  " ": 0.195, "-": 0.382, ".": 0.222, "'": 0.232, "’": 0.215, "&": 0.63,
};
/** Width of a line in capitals, in em. */
const ems = (text: string) =>
  [...text.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")].reduce((w, ch) => w + (GLYPH[ch] ?? 0.6), 0);

/** The biggest whole size from `max` down to `min` at which the line fits in `width`. */
export function fitDisplay(text: string, max: number, min: number, width: number): number {
  const w = ems(text);
  return w === 0 ? max : Math.max(min, Math.min(max, Math.floor(width / w)));
}

/** Nunito text (about 0.56 em per letter), never bigger than `max`. */
export const fitBody = (text: string, max: number, width: number) => Math.min(max, Math.floor(width / (Math.max(1, [...text].length) * 0.56)));

export type NameLine = { text: string; first: boolean };

/**
 * The performer's name stacked beside the photo: first name, then the rest on
 * one or two lines, whichever gives the biggest letters inside width × height.
 */
export function stackName(name: string, max: number, width: number, height: number): { lines: NameLine[]; size: number } {
  const { first, last } = splitName(name);
  const rest = last.split(" ").filter(Boolean);
  const options: string[][] = [[first, last].filter(Boolean)];
  for (let i = 1; i < rest.length; i++) options.push([first, rest.slice(0, i).join(" "), rest.slice(i).join(" ")]);
  let best = { lines: options[0], size: 0 };
  for (const lines of options) {
    const size = Math.min(max, Math.floor(height / lines.length), ...lines.map((l) => fitDisplay(l, max, 20, width)));
    if (size > best.size) best = { lines, size };
  }
  return { lines: best.lines.map((text, i) => ({ text, first: i === 0 })), size: best.size };
}

/** Design A: a photo box with the name, and a small ticket per date in 1, 2 or 3 columns. */
export function layoutA(n: number) {
  const cols = n <= 3 ? 1 : n <= 12 ? 2 : 3;
  const tight = n > 8;
  const dense = n > 12;
  const gap = dense ? 10 : tight ? 12 : 16;
  const row = dense ? 76 : tight ? 84 : n <= 3 ? 124 : 132;
  const rows = Math.max(1, Math.ceil(n / cols));
  const listH = rows * row + (rows - 1) * gap;
  const stub = dense ? 84 : tight ? 130 : 124;
  const pad = dense ? 14 : 22;
  const cell = Math.floor((936 - gap * (cols - 1)) / cols);
  return {
    cols, tight, dense, gap, row, listH, stub, pad, cell,
    /** The photo box takes what is left of 1174px (logo row 124 + gaps 10 and 24), at most 760px. */
    photoH: Math.min(760, 1174 - 124 - 10 - 24 - listH),
    stubRow: tight && !dense,
    day: dense ? 38 : tight ? 46 : 62,
    month: dense ? 18 : tight ? 22 : 24,
    city: dense ? 27 : tight ? 34 : 44,
    country: dense ? 20 : tight ? 22 : 26,
    /** Room for the city and country. */
    textW: cell - stub - pad - 10,
  };
}

/** Design B: one tall yellow ticket, photo and name on top, the dates as rows (two columns past 12). */
export function layoutB(n: number) {
  const dense = n > 12;
  const cols = dense ? 2 : 1;
  const top = n <= 3 ? 580 : n <= 4 ? 520 : n <= 6 ? 450 : n <= 8 ? 400 : n <= 10 ? 360 : n > 20 ? 250 : dense ? 290 : 330;
  const rows = Math.max(1, Math.ceil(n / cols));
  const photoW = Math.min(500, Math.round((top - 38) * 1.18));
  return {
    dense, cols, top, rows, photoW,
    photoH: top - 38,
    nameW: 960 - photoW - 104,
    row: Math.min(98, Math.floor((1046 - top - 74) / rows)),
    text: n <= 6 ? 48 : n <= 8 ? 42 : 37,
    dateW: n <= 6 ? 180 : n <= 8 ? 158 : 140,
    country: n <= 6 ? 28 : n <= 8 ? 26 : 24,
  };
}

/** Design C: a big photo that fades into the purple, then the name and the cities in a grid. */
export function layoutC(n: number) {
  const cols = n > 12 ? 4 : n === 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(n / cols));
  const few = n <= 2 || n === 4;
  const photoW = rows <= 2 ? 1080 : rows === 3 ? 915 : rows === 4 ? 780 : rows === 5 ? 700 : 616;
  return {
    cols, rows, photoW,
    photoH: rows === 1 ? 870 : Math.round(photoW * 0.752),
    cell: n === 1 ? 900 : few ? 440 : n > 12 ? 226 : 308,
    name: rows <= 2 ? 136 : rows === 3 ? 116 : 104,
    city: few ? 64 : rows <= 2 ? 48 : rows === 3 ? 42 : n > 12 ? 28 : 38,
    date: few ? 50 : rows <= 2 ? 42 : rows === 3 ? 36 : n > 12 ? 26 : 31,
    country: few ? 30 : rows <= 2 ? 25 : n > 12 ? 18 : 23,
    gap: rows <= 2 ? 40 : rows === 3 ? 28 : n > 12 ? 16 : 20,
    lineGap: rows <= 2 ? 8 : n > 12 ? 3 : 5,
    top: rows <= 2 ? 36 : 24,
  };
}

/** Download file name: comedy-radar-tour-<tour-slug>-a.png */
export function tourPostFileName(slug: string, design: TourDesign): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "tour";
  return `comedy-radar-tour-${safe}-${design}.png`;
}

/** Instagram caption with the ticked dates. */
export function tourPostCaption(tour: TourPost, dates: TourPostDate[]): string {
  const name = tour.performer.name.replace(/\s+/g, " ").trim();
  const handle = instagramHandle(tour.performer.instagram_url);
  const lines = dates.map((d) => {
    const p = showDateParts(d.startsAt);
    return `🗓 ${p.day} ${p.monthLong} · ${[d.city, d.country].filter(Boolean).join(", ")}${d.soldOut ? " (sold out)" : ""}`;
  });
  return [
    `${name} is going on tour 📡`,
    "",
    // An Arabic tour name stays on its own line, so Arabic and English never share a line.
    hasArabic(tour.name) ? tour.name : `🎤 ${tour.name}`,
    ...lines,
    "",
    "🎟 All dates and ticket links: link in bio",
    ...(handle ? [`📸 Follow ${handle}`] : []),
    "",
    `#standupcomedy #comedyradar #comedytour ${nameTag(name)}`.trim(),
  ].join("\n");
}
