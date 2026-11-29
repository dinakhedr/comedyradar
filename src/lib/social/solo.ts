/**
 * Solo show social image (docs/social-templates.md, template 2): which shows
 * count, the date parts, text sizes, file name and caption. Pure functions,
 * tested in solo.test.ts and shared by the admin page and the image route.
 */
import { pickPosters } from "@/lib/posters";
import { CHAR_WIDTH, instagramHandle, nameTag, splitName } from "./text";

/** Every city uses this until cities get their own time zone (the whole site is on Cairo time). */
export const DEFAULT_TIME_ZONE = "Africa/Cairo";

/** The columns the picker and the image route read (one query shape for both). */
export const SOLO_SHOW_SELECT =
  "id, slug, title, starts_at, status, poster_url, poster_tall_url, tour_id, " +
  "tours(name, poster_url, poster_tall_url), " +
  "venues(name, area, cities(name, countries(code, name))), " +
  "cities(name, countries(code, name)), " +
  "show_performers(comedian_id, group_id, link_status, comedians(id, name, name_ar, slug, photo_url, instagram_url), " +
  "comedy_groups(id, name, name_ar, slug, photo_url, instagram_url))";

/** Shows that people can see on the site (the default list, with or without past dates). */
export const PUBLIC_STATUSES = ["published", "sold_out"] as const;

type Place = { name: string; countries: { code: string; name: string } | null } | null;
type RawPerson = { id: string; name: string; name_ar: string | null; slug: string; photo_url: string | null; instagram_url: string | null };

/** The one act on the show: a comedian, or a group / comedy club (e.g. Cairo Comedy Club). */
export type SoloPerformer = RawPerson & { kind: "comedian" | "group" };
export type RawSoloShow = {
  id: string;
  slug: string;
  title: string | null;
  starts_at: string;
  status: string;
  poster_url: string | null;
  poster_tall_url: string | null;
  tour_id: string | null;
  tours: { name: string; poster_url: string | null; poster_tall_url: string | null } | null;
  venues: { name: string; area?: string | null; cities: Place } | null;
  cities: Place;
  show_performers:
    | { comedian_id: string | null; group_id: string | null; link_status: string; comedians: RawPerson | null; comedy_groups?: RawPerson | null }[]
    | null;
};

export type SoloShow = {
  id: string;
  slug: string;
  title: string;
  tourName: string | null;
  startsAt: string;
  status: string;
  /** The show's own wide poster, else the tour's; null when there is none. */
  poster: string | null;
  /** The comedian, or the group / club, performing. */
  performer: SoloPerformer;
  venue: string;
  /** The venue's area inside its city (e.g. Sheikh Zayed), or "". */
  area: string;
  city: string;
  country: string;
  /** ISO 3166-1 alpha-2, upper case (countries.code). */
  countryCode: string;
  timeZone: string;
};

/**
 * A show for the Solo show tab, or null when it does not have exactly one
 * performer (declined links do not count). The performer can be a comedian
 * or a group / comedy club.
 */
export function toSoloShow(s: RawSoloShow): SoloShow | null {
  const perf = (s.show_performers ?? []).filter((p) => p.link_status !== "declined");
  if (perf.length !== 1) return null;
  const p = perf[0];
  const performer: SoloPerformer | null =
    p.comedian_id && p.comedians
      ? { ...p.comedians, kind: "comedian" }
      : p.group_id && p.comedy_groups
        ? { ...p.comedy_groups, kind: "group" }
        : null;
  if (!performer) return null;
  const city = s.venues?.cities ?? s.cities;
  const tourName = s.tour_id && s.tours?.name ? s.tours.name.trim() : null;
  const title = (s.title ?? "").trim() || tourName || "";
  return {
    id: s.id,
    slug: s.slug,
    title,
    tourName,
    startsAt: s.starts_at,
    status: s.status,
    poster: pickPosters(s, s.tour_id ? s.tours : null).wide,
    performer,
    venue: (s.venues?.name ?? "").trim(),
    area: (s.venues?.area ?? "").trim(),
    city: (city?.name ?? "").trim(),
    country: (city?.countries?.name ?? "").trim(),
    countryCode: (city?.countries?.code ?? "").trim().toUpperCase(),
    timeZone: DEFAULT_TIME_ZONE,
  };
}

/** Date parts in the city's time zone: THU / 03 / DEC / 8:00 PM, and the long forms for captions. */
export function showDateParts(iso: string, timeZone = DEFAULT_TIME_ZONE) {
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone, ...o }).format(d);
  const day = Number(part({ day: "numeric" }));
  const time = part({ hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s+/g, " ").toUpperCase();
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return {
    weekdayShort: part({ weekday: "short" }).toUpperCase().slice(0, 3),
    weekdayLong: part({ weekday: "long" }),
    day,
    day2: String(day).padStart(2, "0"),
    monthShort: part({ month: "short" }).toUpperCase().slice(0, 3),
    monthLong: part({ month: "long" }),
    time,
    /** yyyy-mm-dd, for the file name. */
    ymd,
  };
}

/** Download file name: comedy-radar-<show-slug>-<yyyy-mm-dd>.png */
export function soloFileName(slug: string, iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "show";
  return `comedy-radar-${safe}-${showDateParts(iso, timeZone).ymd}.png`;
}

/** Width of the info column: 936 − ticket stub 220 − perforation (40 + 4 + 40). */
export const INFO_WIDTH = 632;

/**
 * Comedian name on one line at 64px, shrinking down to 44px to fit the info
 * column. If it still does not fit, first and last name go on two lines
 * (each line may shrink the same way).
 */
export function soloNameLayout(name: string): { first: string; last: string; size: number; twoLines: boolean } {
  const { first, last } = splitName(name);
  const one = [first, last].filter(Boolean).join(" ");
  const fits = (text: string, size: number) => [...text].length * CHAR_WIDTH * size <= INFO_WIDTH;
  for (let size = 64; size >= 44; size--) if (fits(one, size)) return { first, last, size, twoLines: false };
  if (!last) return { first, last, size: 44, twoLines: false };
  for (let size = 64; size >= 44; size--) if (fits(first, size) && fits(last, size)) return { first, last, size, twoLines: true };
  return { first, last, size: 44, twoLines: true };
}

/** {CityTag}: the city in lower case with only letters and digits ("6th of October" → 6thofoctober). */
export function cityTag(city: string): string {
  return city
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export type SoloTemplate = "new" | "save";
export const SOLO_TEMPLATES: { value: SoloTemplate; label: string }[] = [
  { value: "new", label: "New show" },
  { value: "save", label: "Save the date" },
];

/**
 * Instagram caption for the Solo show post. {TourLine} and {HandleLine} are
 * left out (the whole line) when the show is not part of a tour or the
 * performer has no Instagram link.
 */
export function soloCaption(show: SoloShow, template: SoloTemplate = "new"): string {
  const fullName = show.performer.name.replace(/\s+/g, " ").trim();
  // A group or club keeps its whole name ("Cairo Comedy Club live in Cairo"), a comedian goes by first name.
  const first = show.performer.kind === "group" ? fullName : splitName(fullName).first;
  const d = showDateParts(show.startsAt, show.timeZone);
  const handle = instagramHandle(show.performer.instagram_url);
  const tourLine = show.tourName ? `Part of ${show.tourName}.` : null;
  const handleLine = handle ? `📸 Follow ${handle}` : null;
  const tagCity = cityTag(show.city);
  const tags = ["#standupcomedy", "#comedyradar", tagCity ? `#${tagCity}comedy` : "", nameTag(fullName)].filter(Boolean).join(" ");
  const place = [show.venue, show.city, show.country].filter(Boolean).join(", ");
  const opt = (v: string | null) => (v ? [v] : []);

  const lines =
    template === "new"
      ? [
          `${fullName} is on the radar 📡`,
          "",
          show.title,
          `🗓 ${d.weekdayLong} ${d.day} ${d.monthLong} · ${d.time}`,
          ...(place ? [`📍 ${place}`] : []),
          ...opt(tourLine),
          "",
          "🎟 Show details and ticket link: link in bio",
          ...opt(handleLine),
          "",
          tags,
        ]
      : [
          `Save the date: ${first} live in ${show.city || show.country} 🎤`,
          "",
          `${show.title} · ${d.weekdayLong} ${d.day} ${d.monthLong}, ${d.time}${show.venue ? ` at ${show.venue}` : ""}.`,
          ...opt(tourLine),
          "",
          "Tag the friend you're going with 👇",
          "",
          "🎟 Show details and ticket link: link in bio",
          ...opt(handleLine),
          "",
          tags,
        ];
  return lines.join("\n");
}

/**
 * Poster framing in the 924 × 510 box inside the yellow border. zoom 1–3
 * (1 = fills the box, nothing extra cut), posX / posY = which part shows, in %.
 */
export type PosterFrame = { zoom: number; x: number; y: number };
export const DEFAULT_POSTER_FRAME: PosterFrame = { zoom: 1, x: 50, y: 50 };

const num = (v: string | null | undefined, min: number, max: number, fallback: number) => {
  if (v == null || v.trim() === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Reads ?zoom=&posX=&posY= safely; anything missing or wrong falls back to the default. */
export function posterFrameOf(sp: { get(k: string): string | null }): PosterFrame {
  return {
    zoom: Math.round(num(sp.get("zoom"), 1, 3, DEFAULT_POSTER_FRAME.zoom) * 100) / 100,
    x: Math.round(num(sp.get("posX"), 0, 100, DEFAULT_POSTER_FRAME.x)),
    y: Math.round(num(sp.get("posY"), 0, 100, DEFAULT_POSTER_FRAME.y)),
  };
}

/**
 * Size and offset of an image of `w × h` drawn to cover a `boxW × boxH` box,
 * zoomed and moved to the focus point. Null size = unknown, draw it as cover.
 */
export function coverPlacement(boxW: number, boxH: number, img: { width: number; height: number } | null, f: PosterFrame) {
  const w = img?.width || boxW;
  const h = img?.height || boxH;
  const scale = Math.max(boxW / w, boxH / h) * f.zoom;
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  return {
    width,
    height,
    left: -Math.round(((width - boxW) * f.x) / 100) || 0,
    top: -Math.round(((height - boxH) * f.y) / 100) || 0,
  };
}

/**
 * flag-icons SVGs only have a viewBox; the image renderer needs a width and
 * height on the <svg> tag, or it draws the flag at the wrong scale. The flag is
 * drawn at exactly this size (4:3).
 */
export function sizedFlagSvg(svg: string, width = 64, height = 48): string {
  return svg.replace(/<svg\b([^>]*)>/, (_tag, attrs: string) => {
    const rest = attrs.replace(/\s(width|height)="[^"]*"/g, "");
    return `<svg${rest} width="${width}" height="${height}">`;
  });
}

/** Width and height read from the start of a PNG, GIF or JPEG file; null when unknown. */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const b = bytes;
  const u16 = (i: number) => (b[i] << 8) | b[i + 1];
  const u32 = (i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length > 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) {
    return { width: b[6] | (b[7] << 8), height: b[8] | (b[9] << 8) };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = u16(i + 2);
      // SOF0–SOF15 hold the size (C4, C8 and CC are other markers).
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: u16(i + 5), width: u16(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}
