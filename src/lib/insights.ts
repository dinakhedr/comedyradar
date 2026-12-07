/**
 * Visitor insights (super admin Insights tab, part 2): periods, daily series,
 * totals and the change from the period before. Days are Cairo calendar days
 * written as YYYY-MM-DD.
 */

export const PERIODS = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
  { key: "year", label: "This year" },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

/** Charts never start before this day: the day Comedy Radar went public (Dina, 2026-12-07). */
export const SITE_START = "2026-11-28";
/** The first day a chart draws: the period start, or SITE_START if the period begins earlier. */
export const chartStart = (from: string) => (from < SITE_START ? SITE_START : from);

/** Unique visitors are counted from this day (visitor insights part 1). */
export const PEOPLE_SINCE = "2026-12-06";

export type DayRow = {
  day: string;
  views: number;
  show_views: number;
  clicks: number;
  people: number;
  shows: number;
};
export type Totals = { views: number; show_views: number; clicks: number; people: number };

export const parsePeriod = (value: string | string[] | undefined): PeriodKey => {
  const v = Array.isArray(value) ? value[0] : value;
  return PERIODS.some((p) => p.key === v) ? (v as PeriodKey) : "30";
};

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
};
const daysBetween = (from: string, to: string) =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);

/** Today's date in Cairo. */
export const cairoToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

/**
 * The period's first and last day (today included) and the same number of
 * days just before it, for the comparison.
 */
export function periodRange(period: PeriodKey, today: string) {
  const from = period === "year" ? `${today.slice(0, 4)}-01-01` : addDays(today, -(Number(period) - 1));
  const length = daysBetween(from, today) + 1;
  return { from, to: today, prevFrom: addDays(from, -length), prevTo: addDays(from, -1), length };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** Every day from `from` to `to`, with zeros for days the database left out. */
export function fillDays(rows: Partial<DayRow>[] | null | undefined, from: string, to: string): DayRow[] {
  const byDay = new Map((rows ?? []).filter((r) => r.day).map((r) => [String(r.day).slice(0, 10), r]));
  const out: DayRow[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const r = byDay.get(d) ?? {};
    out.push({
      day: d,
      views: num(r.views),
      show_views: num(r.show_views),
      clicks: num(r.clicks),
      people: num(r.people),
      shows: num(r.shows),
    });
  }
  return out;
}

export function sumDays(rows: DayRow[]): Totals {
  return rows.reduce(
    (t, r) => ({
      views: t.views + r.views,
      show_views: t.show_views + r.show_views,
      clicks: t.clicks + r.clicks,
      people: t.people + r.people,
    }),
    { views: 0, show_views: 0, clicks: 0, people: 0 },
  );
}

/** Share of show page views that led to a "Get tickets" click, 0–100, or null with no show views. */
export const clickRate = (t: Totals) =>
  t.show_views > 0 ? Math.min(100, Math.round((t.clicks / t.show_views) * 100)) : null;

/**
 * Change from the period before, for the tiles. Percent for counts; points for
 * the click rate. Null when there is nothing to compare with.
 */
export function change(current: number | null, previous: number | null, kind: "percent" | "points" = "percent") {
  if (current === null || previous === null) return null;
  if (kind === "points") return { value: current - previous, unit: "pt" as const };
  if (previous === 0) return null;
  return { value: Math.round(((current - previous) / previous) * 100), unit: "%" as const };
}

/** Short day label, e.g. "6 Dec". */
export const dayLabel = (day: string) =>
  toDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "Thu 26 Nov", for chart hover cards. */
export const longDayLabel = (day: string) =>
  toDate(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");

export type BreakdownRow = { key: string; views: number; clicks?: number; country?: string };
export type Breakdown = {
  views: number;
  sources: BreakdownRow[];
  devices: BreakdownRow[];
  countries: BreakdownRow[];
  cities: BreakdownRow[];
};

export const SOURCE_LABELS: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  google: "Google",
  whatsapp: "WhatsApp",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X",
  other_search: "Other search engines",
  comedy_radar: "Inside Comedy Radar",
  other_site: "Other websites",
  direct: "Direct or unknown",
};
export const DEVICE_LABELS: Record<string, string> = { phone: "Phone", tablet: "Tablet", computer: "Computer" };

let regionNames: Intl.DisplayNames | null = null;
/** "EG" → "Egypt"; an empty code means the location was not known. */
export function countryName(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return "Unknown";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Whole-number share of a total, 0 when the total is 0; shares under 1% show as "<1". */
export function share(part: number, total: number): string {
  if (total <= 0 || part <= 0) return "0";
  const p = (part / total) * 100;
  return p < 1 ? "<1" : String(Math.round(p));
}

export type TopPage = { name: string; slug: string; views: number; people: number; club?: boolean };
export type TopShow = { title: string; slug: string; starts_at: string; views: number; people: number; clicks: number };
export type TopLists = { comedians: TopPage[]; groups: TopPage[]; tours: TopPage[]; shows: TopShow[]; clicks: TopShow[] };

/** Ticket clicks per show page view, 0–100, or null without views. */
export const showRate = (s: { views: number; clicks: number }) =>
  s.views > 0 ? Math.min(100, Math.round((s.clicks / s.views) * 100)) : null;

export const ITEM_KINDS = ["comedian", "group", "tour", "show"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const isItemKind = (v: string): v is ItemKind => (ITEM_KINDS as readonly string[]).includes(v);
export const ITEM_LABELS: Record<ItemKind, string> = { comedian: "Comedian", group: "Group", tour: "Tour", show: "Show" };
export const PUBLIC_BASE: Record<ItemKind, string> = { comedian: "/comedians", group: "/groups", tour: "/tours", show: "/shows" };

/** The one-item Insights page, keeping the period (30 days is the default and left out). */
export const itemHref = (kind: ItemKind, slug: string, period: PeriodKey = "30") =>
  `/admin/insights/${kind}/${encodeURIComponent(slug)}${period === "30" ? "" : `?period=${period}`}`;

export type FoundItem = { kind: ItemKind; name: string; slug: string; note?: string };
export type ItemInsights = {
  kind: ItemKind;
  name: string;
  slug: string;
  extra: { club?: boolean; starts_at?: string };
  daily: DayRow[];
  prev: DayRow[];
  breakdown: Breakdown;
  shows: TopShow[];
};

/** Search text safe for a PostgREST ilike filter (no commas, brackets or wildcards). */
export const searchTerm = (q: string) => q.replace(/[%_,().*\\]/g, " ").trim().slice(0, 60);
