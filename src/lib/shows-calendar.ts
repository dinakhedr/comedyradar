/**
 * The monthly shows calendar (/shows/calendar, Dina 2026-12-08).
 * Weeks start on Sunday. Days are Cairo days. It opens on Egypt; ?in=all shows every country.
 * Address example: /shows/calendar?month=2026-12&day=2026-12-10&in=eg&city=cairo
 */
import { cairoParts } from "./dates";
import { DEFAULT_FILTERS, LANGUAGE_OPTIONS, TYPE_OPTIONS, type ShowsFilters, type ShowsLanguage, type ShowsType } from "./shows-filters";

export const CALENDAR_DEFAULT_COUNTRY = "EG";
/** How many months ahead the › arrow can go. */
export const CALENDAR_MONTHS_AHEAD = 12;
/** Shows listed in a desktop day box before "+N more" (compact boxes, 2026-12-08). */
export const CALENDAR_CELL_MAX = 2;

export type YearMonth = { y: number; m: number };

export type CalendarFilters = {
  month: YearMonth;
  /** The picked day (YYYY-MM-DD) or null to let the page choose. */
  day: string | null;
  /** Country code, or null for all countries. */
  country: string | null;
  city: string | null;
  comedian: string | null;
  group: string | null;
  type: ShowsType;
  lang: ShowsLanguage | null;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const slug = (v: string) => (/^[a-z0-9-]{1,80}$/.test(v) ? v : null);
const pad = (n: number) => String(n).padStart(2, "0");

export const monthKey = (ym: YearMonth) => `${ym.y}-${pad(ym.m)}`;
export const dayIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const i = ym.y * 12 + (ym.m - 1) + n;
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
}

const monthIndex = (ym: YearMonth) => ym.y * 12 + ym.m;

export function currentMonth(now: Date): YearMonth {
  const p = cairoParts(now);
  return { y: p.year, m: p.month };
}

/** The Cairo day (YYYY-MM-DD) of an instant. */
export function cairoDayIso(date: Date): string {
  const p = cairoParts(date);
  return dayIso(p.year, p.month, p.day);
}

/**
 * The first month the calendar shows: the month of the first show on the site
 * (Dina, 2026-12-09: the ‹ arrow goes back to past months), never after this month.
 */
export function firstMonth(now: Date, firstShowAt: string | null): YearMonth {
  const thisMonth = currentMonth(now);
  if (!firstShowAt) return thisMonth;
  const first = currentMonth(new Date(firstShowAt));
  return monthIndex(first) < monthIndex(thisMonth) ? first : thisMonth;
}

/** Months the calendar can show: from `first` (default this month) up to CALENDAR_MONTHS_AHEAD ahead. */
export function clampMonth(ym: YearMonth, now: Date, first: YearMonth = currentMonth(now)): YearMonth {
  const min = first;
  const max = addMonths(min, CALENDAR_MONTHS_AHEAD);
  if (monthIndex(ym) < monthIndex(min)) return min;
  if (monthIndex(ym) > monthIndex(max)) return max;
  return ym;
}

/** Reads the calendar from the address; anything unknown falls back to the default. */
export function parseCalendarFilters(raw: Raw, now: Date, firstShown: YearMonth = currentMonth(now)): CalendarFilters {
  const mm = /^(\d{4})-(\d{2})$/.exec(first(raw.month));
  const asked = mm && Number(mm[2]) >= 1 && Number(mm[2]) <= 12 ? { y: Number(mm[1]), m: Number(mm[2]) } : currentMonth(now);
  const month = clampMonth(asked, now, firstShown);
  const dayRaw = first(raw.day);
  const dayNum = Number(dayRaw.slice(8));
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) && dayRaw.startsWith(`${monthKey(month)}-`) && dayNum >= 1 && dayNum <= daysIn(month)
      ? dayRaw
      : null;
  const inRaw = first(raw.in).toLowerCase();
  const country = inRaw === "all" ? null : /^[a-z]{2}$/.test(inRaw) ? inRaw.toUpperCase() : CALENDAR_DEFAULT_COUNTRY;
  const comedian = slug(first(raw.comedian));
  const typeRaw = first(raw.type);
  return {
    month,
    day,
    country,
    city: slug(first(raw.city)),
    comedian,
    group: comedian ? null : slug(first(raw.group)),
    type: TYPE_OPTIONS.some((t) => t.value === typeRaw) ? (typeRaw as ShowsType) : "all",
    lang: (LANGUAGE_OPTIONS.find((o) => o.value === first(raw.lang))?.value ?? null) as ShowsLanguage | null,
  };
}

/** The address of the calendar; the defaults (this month, Egypt) are left out. */
export function calendarHref(f: CalendarFilters, change: Partial<CalendarFilters> = {}, now = new Date()): string {
  const n = { ...f, ...("month" in change && !("day" in change) ? { day: null } : {}), ...change };
  const p = new URLSearchParams();
  if (monthKey(n.month) !== monthKey(currentMonth(now))) p.set("month", monthKey(n.month));
  if (n.day) p.set("day", n.day);
  if (n.country !== CALENDAR_DEFAULT_COUNTRY) p.set("in", n.country ? n.country.toLowerCase() : "all");
  if (n.city) p.set("city", n.city);
  if (n.comedian) p.set("comedian", n.comedian);
  else if (n.group) p.set("group", n.group);
  if (n.type !== "all") p.set("type", n.type);
  if (n.lang) p.set("lang", n.lang);
  const qs = p.toString();
  return qs ? `/shows/calendar?${qs}` : "/shows/calendar";
}

/** The same filters as All shows filters (the whole month as "Pick dates"), for the database query. */
export function calendarToShowsFilters(f: CalendarFilters): ShowsFilters {
  return {
    ...DEFAULT_FILTERS,
    when: "dates",
    from: dayIso(f.month.y, f.month.m, 1),
    to: dayIso(f.month.y, f.month.m, daysIn(f.month)),
    country: f.country,
    city: f.city,
    comedian: f.comedian,
    group: f.group,
    type: f.type,
    lang: f.lang,
  };
}

/** The List view address with the calendar's filters (the month is not kept). */
export function listHrefFromCalendar(f: CalendarFilters): string {
  const p = new URLSearchParams();
  if (f.country) p.set("in", f.country.toLowerCase());
  if (f.city) p.set("city", f.city);
  if (f.comedian) p.set("comedian", f.comedian);
  else if (f.group) p.set("group", f.group);
  if (f.type !== "all") p.set("type", f.type);
  if (f.lang) p.set("lang", f.lang);
  const qs = p.toString();
  return qs ? `/shows?${qs}` : "/shows";
}

/** The Calendar view address with the All shows filters that the calendar knows. */
export function calendarHrefFromList(f: ShowsFilters): string {
  const p = new URLSearchParams();
  if (f.country && f.country !== CALENDAR_DEFAULT_COUNTRY) p.set("in", f.country.toLowerCase());
  if (f.city) p.set("city", f.city);
  if (f.comedian) p.set("comedian", f.comedian);
  else if (f.group) p.set("group", f.group);
  if (f.type !== "all") p.set("type", f.type);
  if (f.lang) p.set("lang", f.lang);
  const qs = p.toString();
  return qs ? `/shows/calendar?${qs}` : "/shows/calendar";
}

export function daysIn(ym: YearMonth): number {
  return new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
}

export type CalendarDay = { iso: string; day: number; inMonth: boolean };

/** The weeks of a month, Sunday first, padded with the days of the months around it. */
export function monthWeeks(ym: YearMonth): CalendarDay[][] {
  const firstWeekday = new Date(Date.UTC(ym.y, ym.m - 1, 1)).getUTCDay(); // 0 = Sunday
  const total = Math.ceil((firstWeekday + daysIn(ym)) / 7) * 7;
  const days: CalendarDay[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(Date.UTC(ym.y, ym.m - 1, 1 - firstWeekday + i));
    days.push({
      iso: dayIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() + 1 === ym.m,
    });
  }
  return Array.from({ length: total / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
}

/** Shows grouped by Cairo day, each day in time order. */
export function groupByDay<T extends { starts_at: string }>(shows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const s of [...shows].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const k = cairoDayIso(new Date(s.starts_at));
    const list = map.get(k);
    if (list) list.push(s);
    else map.set(k, [s]);
  }
  return map;
}

/**
 * The day whose shows are listed under the calendar: the picked day; otherwise
 * today (this month) or the first day with shows from today on; otherwise the first day with shows.
 */
export function pickDay(f: CalendarFilters, byDay: Map<string, unknown[]>, now: Date): string | null {
  if (f.day) return f.day;
  const today = cairoDayIso(now);
  const days = [...byDay.keys()].sort();
  if (today.startsWith(monthKey(f.month))) {
    if (byDay.has(today)) return today;
    return days.find((d) => d > today) ?? today;
  }
  return days[0] ?? null;
}

/** "Wednesday 10 December" for the day heading. */
export function dayHeading(iso: string): { weekday: string; date: string; short: string } {
  const [y, m, d] = iso.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d, 12));
  const weekday = at.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const month = at.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  return { weekday, date: `${d} ${month}`, short: `${weekday.slice(0, 3)} ${d} ${month.slice(0, 3)}` };
}

export function monthName(ym: YearMonth): string {
  return new Date(Date.UTC(ym.y, ym.m - 1, 15)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
}

/** "8 PM" or "7:30 PM": short time for the day boxes. */
export function shortTime(date: Date): string {
  const p = cairoParts(date);
  const h = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h}${p.minute ? `:${pad(p.minute)}` : ""} ${p.hour < 12 ? "AM" : "PM"}`;
}

/** The month a day (YYYY-MM-DD) is in. */
export function monthOfDay(iso: string): YearMonth {
  return { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) };
}

/** The day n days after (or before) a day. */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d + n));
  return dayIso(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate());
}

/**
 * The day panel's ‹ › days: the day before (not before the first month the calendar
 * shows) and the day after (not past the last month). Null when there is no such day.
 */
export function dayMover(iso: string, now: Date, first: YearMonth = currentMonth(now)): { prev: string | null; next: string | null } {
  const firstDay = dayIso(first.y, first.m, 1);
  const last = addMonths(currentMonth(now), CALENDAR_MONTHS_AHEAD);
  const lastDay = dayIso(last.y, last.m, daysIn(last));
  const prev = addDays(iso, -1);
  const next = addDays(iso, 1);
  return { prev: prev >= firstDay ? prev : null, next: next <= lastDay ? next : null };
}
