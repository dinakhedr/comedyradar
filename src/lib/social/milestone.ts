/**
 * Milestone posts (docs/social-templates.md, template 4): one 1080 × 1350
 * Instagram card per type, with a big number. The number starts from the
 * website's count and can be changed before downloading (e.g. "100+").
 */

export const MILESTONE_SIZE = { width: 1080, height: 1350 } as const;

export type MilestoneType = "comedians" | "groups" | "shows" | "venues";

export const MILESTONE_TYPES: { value: MilestoneType; label: string; design: string }[] = [
  { value: "comedians", label: "Comedians", design: "Spotlight" },
  { value: "groups", label: "Groups & Clubs", design: "Speech bubbles" },
  { value: "shows", label: "Shows", design: "Ticket" },
  { value: "venues", label: "Venues", design: "Radar" },
];

export const isMilestoneType = (v: string | null | undefined): v is MilestoneType => MILESTONE_TYPES.some((t) => t.value === v);

/** The website's numbers, read when the tab opens. */
export type MilestoneCounts = { comedians: number; groups: number; shows: number; venues: number; cities: number };

/** Longest number box: "1,000+" or "10K+" fit; more would not fit the card. */
export const MILESTONE_NUMBER_MAX = 6;

/**
 * Keeps only digits, a comma, a dot, K and a final "+", so the box can say
 * "110", "100+", "1,000" or "1K+". Empty when nothing usable is left.
 */
export function cleanMilestoneNumber(v: string | null | undefined): string {
  const s = (v ?? "")
    .toUpperCase()
    .replace(/[^0-9,.K+]/g, "")
    .replace(/\+(?=.)/g, "");
  if (!/[0-9]/.test(s)) return "";
  return s.slice(0, MILESTONE_NUMBER_MAX);
}

/** Width each design has for the number, in px (inside the curtains, bubble, ticket, radar). */
const NUMBER_ROOM: Record<MilestoneType, number> = { comedians: 740, groups: 580, shows: 600, venues: 740 };
/** Approved size for a short number (Dina, 2026-12-09). */
const NUMBER_BASE: Record<MilestoneType, number> = { comedians: 430, groups: 420, shows: 430, venues: 430 };
/** Letter spacing on the number, in px. */
export const NUMBER_SPACING = 6;
/** Luckiest Guy advance widths (per 1px of font size), measured from assets/fonts/LuckiestGuy-Regular.ttf. */
const GLYPH: Record<string, number> = {
  "0": 0.633, "1": 0.388, "2": 0.509, "3": 0.528, "4": 0.539, "5": 0.531, "6": 0.573, "7": 0.506, "8": 0.571, "9": 0.555,
  ",": 0.223, ".": 0.222, K: 0.614, "+": 0.456,
};

/**
 * Number size in px: the approved size when it fits, smaller when the number
 * is wider than its shape (e.g. "100" on the ticket, "1,000+" anywhere).
 */
export function milestoneNumberSize(type: MilestoneType, n: string): number {
  const chars = [...n];
  const ems = chars.reduce((w, ch) => w + (GLYPH[ch] ?? 0.6), 0);
  if (ems === 0) return NUMBER_BASE[type];
  const fit = Math.floor((NUMBER_ROOM[type] - NUMBER_SPACING * chars.length) / ems);
  return Math.max(100, Math.min(NUMBER_BASE[type], fit));
}

/** Words under the number on each card. */
export const MILESTONE_LABEL: Record<MilestoneType, string> = {
  comedians: "COMEDIANS",
  groups: "GROUPS & CLUBS",
  shows: "SHOWS",
  venues: "VENUES",
};

/** "1 city" / "23 cities" (the venues card line). */
export const citiesLine = (cities: string) => `${cities} ${cities === "1" ? "CITY" : "CITIES"}`;

const TAGS = {
  comedians: "#standupcomedy #comedyradar #livecomedy #comedians",
  groups: "#standupcomedy #comedyradar #comedyclub #livecomedy",
  shows: "#standupcomedy #comedyradar #comedyshow #livecomedy",
  venues: "#standupcomedy #comedyradar #comedyvenues #livecomedy",
} as const;

/** Instagram caption (Dina approved 2026-12-09; not Egypt-only, we list shows abroad too). */
export function milestoneCaption(type: MilestoneType, n: string, cities = ""): string {
  switch (type) {
    case "comedians":
      return [
        `🎤 ${n} comedians are now on Comedy Radar!`,
        "",
        "Local favourites, rising names and comedians on tour: find every comedian and their next show, all in one place.",
        "",
        "Thank you to every comedian who makes us laugh 💛",
        "👉 Find your favourite comedian: link in bio",
        "",
        TAGS.comedians,
      ].join("\n");
    case "groups":
      return [
        `💬 ${n} comedy groups and clubs are now on Comedy Radar!`,
        "",
        "See who's in each group or club and when they perform next.",
        "",
        "Tag your favourite group below 👇",
        "👉 Explore groups and clubs: link in bio",
        "",
        TAGS.groups,
      ].join("\n");
    case "shows":
      return [
        `🎟 ${n} comedy shows listed on Comedy Radar so far!`,
        "",
        "At home and abroad, every show in one place: dates, venues, lineups and ticket links. Never miss a night of live comedy again.",
        "",
        "What's the best show you've seen this year? 👇",
        "👉 See what's on: link in bio",
        "",
        TAGS.shows,
      ].join("\n");
    case "venues":
      return [
        cities ? `📍 ${n} comedy venues in ${cities} ${cities === "1" ? "city" : "cities"} are now on Comedy Radar!` : `📍 ${n} comedy venues are now on Comedy Radar!`,
        "",
        "Find the comedy spots near you and what's playing there next, wherever you are.",
        "",
        "Which venue should we add next? Tell us in the comments 👇",
        "👉 Find a venue near you: link in bio",
        "",
        TAGS.venues,
      ].join("\n");
  }
}

/** e.g. comedy-radar-milestone-comedians-110.png */
export function milestoneFileName(type: MilestoneType, n: string): string {
  const num = n.replace(/\+/g, "-plus").replace(/[^0-9a-z-]/gi, "").toLowerCase() || "number";
  return `comedy-radar-milestone-${type}-${num}.png`;
}
