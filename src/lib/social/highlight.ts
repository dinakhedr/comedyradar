/**
 * Highlight covers (docs/social-templates.md, template 6): the round Instagram
 * highlight cover of a month, 1080 × 1080. Pure functions, shared by the admin
 * tab and the image route.
 */
import { DEFAULT_TIME_ZONE } from "./show-post";

export const HIGHLIGHT_SIZE = { width: 1080, height: 1080 } as const;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type HighlightMonth = { month: number; year: number };

/** Reads ?month=1..12 and ?year=; null when either is missing or out of range. */
export function highlightOf(sp: { get(k: string): string | null }): HighlightMonth | null {
  const m = sp.get("month") ?? "";
  const y = sp.get("year") ?? "";
  if (!/^\d{1,2}$/.test(m) || !/^20\d{2}$/.test(y)) return null;
  const month = Number(m);
  return month >= 1 && month <= 12 ? { month, year: Number(y) } : null;
}

/** The month it is now in Cairo (the tab opens on it). */
export function currentMonth(now: Date = new Date()): HighlightMonth {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE, year: "numeric", month: "2-digit" }).format(now).split("-").map(Number);
  return { month, year };
}

/** Years in the dropdown: last year, this year and the next two. */
export const highlightYears = (thisYear: number): number[] => [-1, 0, 1, 2].map((d) => thisYear + d);

/** The name to give the highlight on Instagram: "Jan 2027". */
export const highlightName = ({ month, year }: HighlightMonth) => `${MONTHS[month - 1]} ${year}`;

/** e.g. comedy-radar-highlight-jan-2027.png */
export const highlightFileName = ({ month, year }: HighlightMonth) => `comedy-radar-highlight-${MONTHS[month - 1].toLowerCase()}-${year}.png`;
