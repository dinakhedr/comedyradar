/**
 * Show social image (docs/social-templates.md, template 2): which shows
 * count, the date parts, text sizes, file name and caption. Pure functions,
 * tested in show-post.test.ts and shared by the admin page and the image route.
 */
import { bookingWays, formatBookingPhone } from "@/lib/booking-phone";
import { pickPosters } from "@/lib/posters";
import { CHAR_WIDTH, instagramHandle, nameTag, splitName } from "./text";
import { hasArabic, wrapLines } from "./arabic";

/** For comparing names: lower case, single spaces. */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Every city uses this until cities get their own time zone (the whole site is on Cairo time). */
export const DEFAULT_TIME_ZONE = "Africa/Cairo";

/** The columns the picker and the image route read (one query shape for both). */
export const SHOW_POST_SELECT =
  "id, slug, title, starts_at, status, poster_url, poster_tall_url, tour_id, equal_lineup, free_entry, ticket_url, booking_phone, booking_whatsapp, booking_calls, " +
  "tours(name, poster_url, poster_tall_url), " +
  "venues!shows_venue_id_fkey(name, area, cities(name, countries(code, name))), " +
  "cities(name, countries(code, name)), " +
  "show_performers(comedian_id, group_id, link_status, billing_order, is_special_guest, is_opening_act, is_host, comedians(id, name, name_ar, slug, photo_url, instagram_url), " +
  "comedy_groups(id, name, name_ar, slug, photo_url, instagram_url, is_organiser, is_club))";

/** Shows that people can see on the site (the default list, with or without past dates). */
export const PUBLIC_STATUSES = ["published", "sold_out"] as const;

type Place = { name: string; countries: { code: string; name: string } | null } | null;
type RawPerson = { id: string; name: string; name_ar: string | null; slug: string; photo_url: string | null; instagram_url: string | null };

/** An act on the show: a comedian, or a group / comedy club (e.g. Cairo Comedy Club). */
export type ShowPerformer = RawPerson & {
  kind: "comedian" | "group";
  /** Starred in the lineup by the super admin. */
  special_guest?: boolean;
  /** Marked with the mic in the lineup by the super admin (Dina, 2026-12-17). */
  opening_act?: boolean;
  /** Marked with the megaphone in the lineup by the super admin (Dina, 2026-12-30). */
  host?: boolean;
  /** A group set as a show organiser (production house or venue, Dina 2026-12-08). */
  is_organiser?: boolean | null;
  /** A group ticked as a comedy club. */
  is_club?: boolean | null;
};
export type RawShowPost = {
  id: string;
  slug: string;
  title: string | null;
  starts_at: string;
  status: string;
  poster_url: string | null;
  poster_tall_url: string | null;
  tour_id: string | null;
  /** "Show all comedians equally" (super admin tick on Edit show). */
  equal_lineup?: boolean | null;
  /** Free Entry (no tickets to buy); ticket_url is then an optional booking link. */
  free_entry?: boolean | null;
  ticket_url?: string | null;
  /** Booking by phone (digits with country code) and which ways. */
  booking_phone?: string | null;
  booking_whatsapp?: boolean | null;
  booking_calls?: boolean | null;
  tours: { name: string; poster_url: string | null; poster_tall_url: string | null } | null;
  venues: { name: string; area?: string | null; cities: Place } | null;
  cities: Place;
  show_performers:
    | {
        comedian_id: string | null;
        group_id: string | null;
        link_status: string;
        billing_order?: number | null;
        is_special_guest?: boolean | null;
        is_opening_act?: boolean | null;
        is_host?: boolean | null;
        comedians: RawPerson | null;
        comedy_groups?: (RawPerson & { is_organiser?: boolean | null; is_club?: boolean | null }) | null;
      }[]
    | null;
};

export type ShowPost = {
  id: string;
  slug: string;
  title: string;
  tourName: string | null;
  startsAt: string;
  status: string;
  /** The show's own wide poster, else the tour's; null when there is none. */
  poster: string | null;
  /** The main act: the group / club when there is one, else the headliner comedian. */
  performer: ShowPerformer;
  /** The other comedians on the bill (the lineup), in billing order; empty for a one-act show. */
  lineup: ShowPerformer[];
  /** "Show all comedians equally": the caption lists the main act in the lineup, with no Follow line. */
  equalLineup: boolean;
  /** Free Entry: the image and caption say so (Dina, 2026-12-02). */
  freeEntry: boolean;
  /** Free Entry with a booking link: the caption says booking is needed. */
  bookingNeeded: boolean;
  /** Booking by phone: the caption line, e.g. "Book on WhatsApp or call: 010 1234 5678". */
  phoneLine?: string | null;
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
 * A show for the Show tab, or null when it has no performer (declined links
 * do not count). The main act is the group / comedy club when there is one,
 * else the headliner (billing order 1); the other comedians are the lineup.
 * Example: Cairo Jazz Club with five comedians = club + lineup of five.
 */
export function toShowPost(s: RawShowPost): ShowPost | null {
  const acts = (s.show_performers ?? [])
    .filter((p) => p.link_status !== "declined")
    .map((p, i) => ({
      order: p.billing_order ?? 1,
      i,
      act:
        p.comedian_id && p.comedians
          ? ({ ...p.comedians, kind: "comedian", special_guest: p.is_special_guest === true, opening_act: p.is_opening_act === true && p.is_special_guest !== true, host: p.is_host === true && p.is_special_guest !== true && p.is_opening_act !== true } as ShowPerformer)
          : p.group_id && p.comedy_groups
            ? ({ ...p.comedy_groups, kind: "group" } as ShowPerformer)
            : null,
    }))
    .filter((a): a is { order: number; i: number; act: ShowPerformer } => a.act !== null)
    .sort((a, b) => a.order - b.order || a.i - b.i)
    .map((a) => a.act);
  if (acts.length === 0) return null;
  const performer = acts.find((a) => a.kind === "group") ?? acts[0];
  const lineup = acts.filter((a) => a !== performer && a.kind === "comedian");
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
    lineup,
    equalLineup: s.equal_lineup === true && lineup.length > 0,
    freeEntry: s.free_entry === true,
    bookingNeeded: s.free_entry === true && (!!s.ticket_url || !!s.booking_phone),
    phoneLine: s.booking_phone ? phoneCaption(s.booking_phone, s.booking_whatsapp !== false, s.booking_calls !== false) : null,
    venue: (s.venues?.name ?? "").trim(),
    area: (s.venues?.area ?? "").trim(),
    city: (city?.name ?? "").trim(),
    country: (city?.countries?.name ?? "").trim(),
    countryCode: (city?.countries?.code ?? "").trim().toUpperCase(),
    timeZone: DEFAULT_TIME_ZONE,
  };
}

/** What goes big on the image and leads the caption: the show name or the main act (Dina, 2026-12-08). */
export type ShowPostLead = "show" | "act";

/**
 * The starting choice of the "Big name" toggle: the show name for a show organiser's show
 * (Dina, 2026-12-08) and for a comedian's show with "Show all comedians equally" ticked
 * (2026-12-01); for a club show too (2026-12-23); otherwise the main act.
 */
export function defaultLead(show: Pick<ShowPost, "performer" | "lineup" | "title" | "equalLineup">): ShowPostLead {
  if (!show.title) return "act";
  return isOrganiserShow(show) || isClubShow(show) || (show.equalLineup && show.performer.kind === "comedian") ? "show" : "act";
}

/**
 * The two text lines under the date. "act": the main act big and the show title small.
 * "show": the show title big and the whole lineup small in `people`, with no `title`;
 * a show organiser is left out of that lineup (it organises, it does not perform).
 * A club show has three lines (Dina, 2026-12-23): show, club, comedians ("show") or
 * club, show, comedians ("act"); `people` are all the comedians, in the smallest text.
 */
export function showPostHeadings(
  show: Pick<ShowPost, "performer" | "lineup" | "title" | "equalLineup">,
  lead: ShowPostLead = defaultLead(show),
): { name: string; title: string; people?: string[] } {
  if (isClubShow(show)) {
    const club = show.performer.name.replace(/\s+/g, " ").trim();
    const people = show.lineup.map((p) => p.name.replace(/\s+/g, " ").trim());
    return lead === "show" ? { name: show.title, title: club, people } : { name: club, title: show.title, people };
  }
  if (lead === "act" || !show.title) return { name: show.performer.name, title: show.title };
  const acts = isOrganiserShow(show) ? show.lineup : [show.performer, ...show.lineup];
  const people = acts.map((p) => p.name.replace(/\s+/g, " ").trim());
  return people.length ? { name: show.title, title: "", people } : { name: show.title, title: show.performer.name };
}

/** Nunito Bold / ExtraBold: about 0.54 × the font size per character. */
const NAME_CHAR = 0.54;
/** Smallest text for the comedians' names: still readable on a phone. */
const NAMES_MIN_SIZE = 20;
/** Line height of the names. */
export const NAMES_LINE = 1.2;
/** The space over the poster that can be given to a long lineup (the poster moves up). */
export const MAX_LIFT = 40;

/** Names on lines of `width`, a name kept whole on one line ("Denar Ehab" is never split). */
function wrapNames(names: string[], width: number, size: number): string[] {
  const perLine = Math.floor(width / (size * NAME_CHAR));
  const lines: string[] = [];
  names.forEach((name, i) => {
    const item = i < names.length - 1 ? `${name},` : name;
    const last = lines[lines.length - 1];
    if (last !== undefined && [...last].length + 1 + [...item].length <= perLine) lines[lines.length - 1] = `${last} ${item}`;
    else lines.push(...wrapLines(item, width, size, NAME_CHAR, 99));
  });
  return lines;
}

/**
 * Every comedian's name, never "+N more" (Dina, 2026-12-28). `room` is the height left for the
 * names. The text goes from `base` px down to 20px to fit; then the poster moves up (`lift`, at
 * most 40px); then, for a very long lineup, the poster gets smaller by `shrink` px of height.
 */
export function fitLineup(names: string[], base: number, room: number): { lines: string[]; size: number; lift: number; shrink: number } {
  if (names.length === 0) return { lines: [], size: base, lift: 0, shrink: 0 };
  const at = (size: number) => {
    const lines = wrapNames(names, INFO_WIDTH, size);
    return { lines, size, over: Math.max(0, Math.ceil(lines.length * size * NAMES_LINE - room)) };
  };
  for (const spare of [0, MAX_LIFT]) {
    for (let size = base; size >= NAMES_MIN_SIZE; size--) {
      const { lines, over } = at(size);
      if (over <= spare) return { lines, size, lift: over, shrink: 0 };
    }
  }
  const { lines, size, over } = at(NAMES_MIN_SIZE);
  return { lines, size, lift: MAX_LIFT, shrink: over - MAX_LIFT };
}

/** The main act is a show organiser: the show name leads, the organiser is credited, not billed. */
export function isOrganiserShow(show: Pick<ShowPost, "performer">): boolean {
  return show.performer.kind === "group" && show.performer.is_organiser === true;
}

/**
 * A comedy club's show (Dina, 2026-12-23): the main act is a group ticked as a club, or a group
 * that lists comedians in its lineup. The club hosts: it is never in the caption's lineup.
 * Show organisers have their own rules.
 */
export function isClubShow(show: Pick<ShowPost, "performer" | "lineup" | "title">): boolean {
  return show.performer.kind === "group" && !isOrganiserShow(show) && !!show.title && (show.performer.is_club === true || show.lineup.length > 0);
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
export function showPostFileName(slug: string, iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "show";
  return `comedy-radar-${safe}-${showDateParts(iso, timeZone).ymd}.png`;
}

/** Width of the info column: 936 − ticket stub 220 − perforation (40 + 4 + 40). */
export const INFO_WIDTH = 632;

/**
 * Comedian name on one line at 64px, shrinking down to 44px to fit the info
 * column. If it still does not fit, first and last name go on two lines
 * (each line may shrink the same way). A longer name (a show or club name) is
 * split at the word that balances the two lines, down to 30px, so it never runs off the image.
 */
export function showNameLayout(name: string): { first: string; last: string; size: number; twoLines: boolean } {
  const { first, last } = splitName(name);
  const one = [first, last].filter(Boolean).join(" ");
  const fits = (text: string, size: number) => [...text].length * CHAR_WIDTH * size <= INFO_WIDTH;
  for (let size = 64; size >= 44; size--) if (fits(one, size)) return { first, last, size, twoLines: false };
  if (!last) return { first, last, size: 44, twoLines: false };
  for (let size = 64; size >= 44; size--) if (fits(first, size) && fits(last, size)) return { first, last, size, twoLines: true };
  const words = one.split(/\s+/);
  const len = (from: number, to?: number) => [...words.slice(from, to).join(" ")].length;
  let cut = 1;
  for (let i = 2; i < words.length; i++) if (Math.max(len(0, i), len(i)) < Math.max(len(0, cut), len(cut))) cut = i;
  const [top, bottom] = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
  let size = 44;
  while (size > 30 && !(fits(top, size) && fits(bottom, size))) size--;
  return { first: top, last: bottom, size, twoLines: true };
}

/** {CityTag}: the city in lower case with only letters and digits ("6th of October" → 6thofoctober). */
export function cityTag(city: string): string {
  return city
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export type ShowPostTemplate = "new" | "save";
export const SHOW_POST_TEMPLATES: { value: ShowPostTemplate; label: string }[] = [
  { value: "new", label: "New show" },
  { value: "save", label: "Save the date" },
];

/**
 * Instagram caption for the Show post. {TourLine}, {HandleLine} and
 * {LineupLine} are left out (the whole line) when the show is not part of a
 * tour, the main act has no Instagram link, or there is no lineup. Special
 * guests get their own line right after the main act's Follow line, before
 * the rest of the lineup (Dina, 2026-12-01).
 */
export function showPostCaption(show: ShowPost, template: ShowPostTemplate = "new", lead: ShowPostLead = defaultLead(show)): string {
  const fullName = show.performer.name.replace(/\s+/g, " ").trim();
  // A group or club keeps its whole name ("Cairo Comedy Club live in Cairo"), a comedian goes by first name.
  const first = show.performer.kind === "group" ? fullName : splitName(fullName).first;
  const d = showDateParts(show.startsAt, show.timeZone);
  const handle = instagramHandle(show.performer.instagram_url);
  // No "Part of" line when the show name already says the tour (Dina, 2026-12-08).
  const tourLine = show.tourName && !norm(show.title).includes(norm(show.tourName)) ? `Part of ${show.tourName}.` : null;
  // "Show all comedians equally" (Dina, 2026-12-01): no Follow line, the main act leads the Lineup line.
  const organiser = isOrganiserShow(show);
  // A show organiser is credited on its own line, never in the lineup (Dina, 2026-12-08).
  // A club is only in the Follow line: not in the lineup, the first line or the hashtags (Dina, 2026-12-23).
  const club = isClubShow(show);
  const handleLine = organiser ? `🎬 Organised by ${handle ?? fullName}` : club ? `📸 Follow ${handle ?? fullName}` : handle && !show.equalLineup ? `📸 Follow ${handle}` : null;
  const lineupLine = lineupText([...(show.equalLineup && !organiser && !club ? [show.performer] : []), ...show.lineup.filter((c) => !c.special_guest && !c.opening_act && !c.host)]);
  // Host (Dina, 2026-12-30): its own line before the special guests.
  const hostLine = hostText(show.lineup);
  const guestLine = specialGuestText(show.lineup);
  // Opening act (Dina, 2026-12-17): its own line after the special guests.
  const openerLine = openingActText(show.lineup);
  const tagCity = cityTag(show.city);
  const tags = ["#standupcomedy", "#comedyradar", tagCity ? `#${tagCity}comedy` : "", club ? "" : nameTag(fullName)].filter(Boolean).join(" ");
  const place = [show.venue, show.city, show.country].filter(Boolean).join(", ");
  const opt = (v: string | null) => (v ? [v] : []);
  // Same rule as the image: with the tick on a comedian's show, the show name leads the caption
  // ("Egyptian Standup Comedy Show is on the radar 📡") and is not repeated under it (Dina, 2026-12-01).
  // Same as the image's "Big name" toggle (Dina, 2026-12-08): the show name leads the caption
  // and is not repeated under it.
  const showLed = (lead === "show" || club) && !!show.title;
  const when = `${d.weekdayLong} ${d.day} ${d.monthLong}, ${d.time}${show.venue ? ` at ${show.venue}` : ""}.`;

  // Free Entry (Dina, 2026-12-02): its own line, and no "ticket link" wording.
  // Booking by phone (Dina, 2026-12-09): the number goes in the caption.
  const ticketLines = show.phoneLine
    ? [...(show.freeEntry ? ["🆓 Free Entry, booking needed"] : []), `📞 ${show.phoneLine}`, "🎟 Show details: link in bio"]
    : !show.freeEntry
    ? ["🎟 Show details and ticket link: link in bio"]
    : show.bookingNeeded
      ? ["🆓 Free Entry, booking needed: link in bio"]
      : ["🆓 Free Entry", "🎟 Show details: link in bio"];

  // An Arabic show name goes on its own line, so Arabic and English never share a line (Dina, 2026-12-08).
  const arabicLead = showLed && hasArabic(show.title);
  const lines =
    template === "new"
      ? [
          ...(arabicLead ? ["📡 New on the radar:", show.title] : [`${showLed ? show.title : fullName} is on the radar 📡`]),
          "",
          ...(showLed ? [] : [show.title]),
          `🗓 ${d.weekdayLong} ${d.day} ${d.monthLong} · ${d.time}`,
          ...(place ? [`📍 ${place}`] : []),
          ...opt(tourLine),
          "",
          ...ticketLines,
          ...opt(handleLine),
          ...opt(hostLine),
          ...opt(guestLine),
          ...opt(openerLine),
          ...opt(lineupLine),
          "",
          tags,
        ]
      : [
          ...(arabicLead
            ? [`🎤 Save the date, live in ${show.city || show.country}:`, show.title]
            : [`Save the date: ${showLed ? show.title : first} live in ${show.city || show.country} 🎤`]),
          "",
          showLed ? when : `${show.title} · ${when}`,
          ...opt(tourLine),
          "",
          "Tag the friend you're going with 👇",
          "",
          ...ticketLines,
          ...opt(handleLine),
          ...opt(hostLine),
          ...opt(guestLine),
          ...opt(openerLine),
          ...opt(lineupLine),
          "",
          tags,
        ];
  return lines.join("\n");
}

/**
 * {LineupLine}: "🎤 Lineup: @a, @b, Ghada Salah": each lineup comedian's
 * Instagram handle, or their name when they have no Instagram link.
 */
export function lineupText(lineup: ShowPerformer[]): string | null {
  if (lineup.length === 0) return null;
  return `🎤 Lineup: ${lineup.map((c) => instagramHandle(c.instagram_url) ?? c.name.replace(/\s+/g, " ").trim()).join(", ")}`;
}

/**
 * {HostLine}: "📣 Host: @a" (or "Hosts: @a, @b") for the lineup comedians
 * marked with the megaphone; null when there are none.
 */
export function hostText(lineup: ShowPerformer[]): string | null {
  const hosts = lineup.filter((c) => c.host);
  if (hosts.length === 0) return null;
  const names = hosts.map((c) => instagramHandle(c.instagram_url) ?? c.name.replace(/\s+/g, " ").trim()).join(", ");
  return `📣 Host${hosts.length > 1 ? "s" : ""}: ${names}`;
}

/**
 * {GuestLine}: "🌟 Special guest: @a" (or "Special guests: @a, @b") for the
 * lineup comedians starred as special guests; null when there are none.
 */
export function specialGuestText(lineup: ShowPerformer[]): string | null {
  const guests = lineup.filter((c) => c.special_guest);
  if (guests.length === 0) return null;
  const names = guests.map((c) => instagramHandle(c.instagram_url) ?? c.name.replace(/\s+/g, " ").trim()).join(", ");
  return `🌟 Special guest${guests.length > 1 ? "s" : ""}: ${names}`;
}

/**
 * {OpenerLine}: "🎙️ Opening act: @a" (or "Opening acts: @a, @b") for the lineup
 * comedians marked with the mic; null when there are none.
 */
export function openingActText(lineup: ShowPerformer[]): string | null {
  const acts = lineup.filter((c) => c.opening_act);
  if (acts.length === 0) return null;
  const names = acts.map((c) => instagramHandle(c.instagram_url) ?? c.name.replace(/\s+/g, " ").trim()).join(", ");
  return `🎙️ Opening act${acts.length > 1 ? "s" : ""}: ${names}`;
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
export function posterFrameOf(sp: { get(k: string): string | null }, standard: PosterFrame = DEFAULT_POSTER_FRAME): PosterFrame {
  return {
    zoom: Math.round(num(sp.get("zoom"), 1, 3, standard.zoom) * 100) / 100,
    x: Math.round(num(sp.get("posX"), 0, 100, standard.x)),
    y: Math.round(num(sp.get("posY"), 0, 100, standard.y)),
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

/** "Book on WhatsApp or call: 010 1234 5678", "Book on WhatsApp: ...", "Call to book: ...". */
export function phoneCaption(digits: string, whatsapp: boolean, calls: boolean): string {
  const ways = bookingWays(whatsapp, calls);
  const lead = ways === "Call" ? "Call to book" : `Book on ${ways}`;
  return `${lead}: ${formatBookingPhone(digits)}`;
}
