/**
 * Visitor insights (super admin Insights tab, part 2): periods, daily series,
 * totals and the change from the period before. Days are Cairo calendar days
 * written as YYYY-MM-DD.
 */

/**
 * Date choices shared by admin Overview and Insights (Dina, 9 Dec 2026): All time is
 * the default; weeks run Saturday to Friday, like the Egyptian week; "Pick dates"
 * is any from–to range. Old links (?period=7, 30, 90) fall back to All time.
 */
export const PERIODS = [
  { key: "all", label: "All time" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"] | "custom";
/** The chosen dates. `from` and `to` are only set for "custom". */
export type Period = { key: PeriodKey; from?: string; to?: string };
export const ALL_TIME: Period = { key: "all" };

/** The first day anything was counted (page views started on 26 Nov 2026). "All time" starts here. */
export const DATA_START = "2026-11-26";
/** Longest range the database answers for (its functions refuse more than 800 days). */
export const MAX_DAYS = 800;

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

const isDay = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && toDay(toDate(v)) === v;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Reads ?period=all|week|month|year|custom&from=YYYY-MM-DD&to=YYYY-MM-DD. "custom"
 * needs real days: they are swapped when reversed, kept on or before today and cut
 * to MAX_DAYS. Anything else is All time.
 */
export function parsePeriod(sp: { period?: string | string[]; from?: string | string[]; to?: string | string[] }, today: string): Period {
  const key = first(sp.period);
  if (key === "week" || key === "month" || key === "year") return { key };
  if (key !== "custom") return ALL_TIME;
  let from = first(sp.from);
  let to = first(sp.to);
  if (!isDay(from) || !isDay(to)) return ALL_TIME;
  if (from > to) [from, to] = [to, from];
  if (to > today) to = today;
  if (from > to) from = to;
  if (daysBetween(from, to) >= MAX_DAYS) from = addDays(to, -(MAX_DAYS - 1));
  return { key: "custom", from, to };
}

/** Saturday on or before a day (weeks run Saturday to Friday). */
export const weekStart = (day: string) => addDays(day, -((toDate(day).getUTCDay() + 1) % 7));

/**
 * The period's first and last day (today included for the built-in choices) and
 * the same number of days just before it, for the ▲▼ comparison. All time has
 * nothing before it, so `compare` is false.
 */
export function periodRange(period: Period, today: string) {
  let from: string;
  let to = today;
  if (period.key === "week") from = weekStart(today);
  else if (period.key === "month") from = `${today.slice(0, 7)}-01`;
  else if (period.key === "year") from = `${today.slice(0, 4)}-01-01`;
  else if (period.key === "custom" && period.from && period.to) {
    from = period.from;
    to = period.to;
  } else from = DATA_START < today ? DATA_START : today;
  const length = daysBetween(from, to) + 1;
  return { from, to, prevFrom: addDays(from, -length), prevTo: addDays(from, -1), length, compare: period.key !== "all" };
}

/**
 * The whole week, month or year, days still to come included, for counting shows by
 * the day they take place. Null for All time (every show, no limits).
 */
export function calendarRange(period: Period, today: string): { from: string; to: string } | null {
  if (period.key === "all") return null;
  const { from, to } = periodRange(period, today);
  if (period.key === "week") return { from, to: addDays(from, 6) };
  if (period.key === "month") return { from, to: addDays(`${addDays(from, 31).slice(0, 7)}-01`, -1) };
  if (period.key === "year") return { from, to: `${from.slice(0, 4)}-12-31` };
  return { from, to };
}

/** The query string for a period ("" for All time), e.g. "period=custom&from=2026-12-01&to=2026-12-07". */
export function periodQuery(period: Period): string {
  if (period.key === "all") return "";
  const q = new URLSearchParams({ period: period.key });
  if (period.key === "custom" && period.from && period.to) {
    q.set("from", period.from);
    q.set("to", period.to);
  }
  return q.toString();
}

/** A page link that keeps the period, plus any extra query values and an optional #part. */
export function periodHref(base: string, period: Period, extra: Record<string, string> = {}, hash = "") {
  const q = new URLSearchParams(periodQuery(period));
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const qs = q.toString();
  return `${base}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
}

/** "All time (since 26 Nov)", "This week (Sat 5 – Fri 11 Dec)", "1 Dec – 7 Dec 2026"… for headings. */
export function periodLabel(period: Period, r: { from: string; to: string }) {
  const range = r.from === r.to ? dayLabel(r.from) : `${dayLabel(r.from)} – ${dayLabel(r.to)}`;
  if (period.key === "all") return `All time (since ${dayLabel(r.from)})`;
  if (period.key === "custom") return range;
  const name = PERIODS.find((p) => p.key === period.key)?.label ?? "";
  return `${name} (${range})`;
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

/** The one-item Insights page, keeping the period (All time is the default and left out). */
export const itemHref = (kind: ItemKind, slug: string, period: Period = ALL_TIME) =>
  periodHref(`/admin/insights/${kind}/${encodeURIComponent(slug)}`, period);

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
