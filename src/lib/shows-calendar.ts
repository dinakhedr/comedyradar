/**
 * The monthly shows calendar (/shows/calendar, Dina 2026-12-08).
 * Weeks start on Sunday. Days are Cairo days.
 * Since 2026-12-12 (Dina: "the filters should reflect the filtered shows whatever the view is")
 * the calendar takes the same filters as the List view, opens on all countries like the list,
 * and switching views keeps every filter.
 * Address example: /shows/calendar?month=2026-12&day=2026-12-10&in=eg&city=cairo&when=weekend
 */
import { cairoParts } from "./dates";
import { parseShowsFilters, showsHref, showsWindow, type ShowsFilters } from "./shows-filters";

/** How many months ahead the › arrow can go. */
export const CALENDAR_MONTHS_AHEAD = 12;
/** Shows listed in a desktop day box before "+N more" (compact boxes, 2026-12-08). */
export const CALENDAR_CELL_MAX = 2;

export type YearMonth = { y: number; m: number };

/** The List view's filters (sort, page and past stay at their defaults) plus the month and picked day. */
export type CalendarFilters = ShowsFilters & {
  month: YearMonth;
  /** The picked day (YYYY-MM-DD) or null to let the page choose. */
  day: string | null;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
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

/**
 * The first and last Cairo day of the When filter (null = open-ended), for the calendar.
 * "All" covers every day, past ones included.
 */
export function whenDays(f: Pick<ShowsFilters, "when" | "from" | "to">, now: Date): { from: string | null; to: string | null } {
  if (f.when === "all") return { from: null, to: null };
  if (f.when === "dates") return { from: f.from, to: f.to };
  const w = showsWindow(f, now, { allowPast: true });
  return { from: cairoDayIso(w.from), to: w.to ? cairoDayIso(new Date(w.to.getTime() - 1)) : null };
}

/** The month the calendar opens on: this month, or the first month of the When filter (before clamping). */
export function defaultMonth(f: Pick<ShowsFilters, "when" | "from" | "to">, now: Date): YearMonth {
  const start = whenDays(f, now).from;
  return start ? monthOfDay(start) : currentMonth(now);
}

/** Reads the calendar from the address; anything unknown falls back to the default. */
export function parseCalendarFilters(raw: Raw, now: Date, firstShown: YearMonth = currentMonth(now)): CalendarFilters {
  const shared: ShowsFilters = { ...parseShowsFilters(raw), sort: "date", page: 1, past: false };
  const mm = /^(\d{4})-(\d{2})$/.exec(first(raw.month));
  const month =
    mm && Number(mm[2]) >= 1 && Number(mm[2]) <= 12
      ? clampMonth({ y: Number(mm[1]), m: Number(mm[2]) }, now, firstShown)
      : clampMonth(defaultMonth(shared, now), now, firstShown);
  const dayRaw = first(raw.day);
  const dayNum = Number(dayRaw.slice(8));
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) && dayRaw.startsWith(`${monthKey(month)}-`) && dayNum >= 1 && dayNum <= daysIn(month)
      ? dayRaw
      : null;
  return { ...shared, month, day };
}

const WHEN_KEYS = ["when", "from", "to"] as const;

/**
 * The address of the calendar. The filters are written as on the List view; the month only
 * when it is not the one the calendar opens on. Changing the When filter goes to its first month.
 */
export function calendarHref(f: CalendarFilters, change: Partial<CalendarFilters> = {}, now = new Date()): string {
  const whenChanged = WHEN_KEYS.some((k) => k in change);
  const n: CalendarFilters = {
    ...f,
    ...("month" in change && !("day" in change) ? { day: null } : {}),
    ...change,
    sort: "date",
    page: 1,
    past: false,
  };
  if (whenChanged && !("month" in change)) {
    n.month = defaultMonth(n, now);
    n.day = null;
  }
  const p = new URLSearchParams(showsHref(n, {}, "/shows/calendar").split("?")[1] ?? "");
  if (monthKey(n.month) !== monthKey(defaultMonth(n, now))) p.set("month", monthKey(n.month));
  if (n.day) p.set("day", n.day);
  const qs = p.toString();
  return qs ? `/shows/calendar?${qs}` : "/shows/calendar";
}

/**
 * The database filters for the month on screen: the month's days, narrowed to the When
 * filter's days. Null when the When filter leaves no day of this month.
 */
export function calendarToShowsFilters(f: CalendarFilters, now: Date): ShowsFilters | null {
  const monthFrom = dayIso(f.month.y, f.month.m, 1);
  const monthTo = dayIso(f.month.y, f.month.m, daysIn(f.month));
  const w = whenDays(f, now);
  const from = w.from && w.from > monthFrom ? w.from : monthFrom;
  const to = w.to && w.to < monthTo ? w.to : monthTo;
  if (from > to) return null;
  return {
    q: f.q,
    when: "dates",
    from,
    to,
    zone: f.zone,
    country: f.country,
    city: f.city,
    comedian: f.comedian,
    group: f.group,
    type: f.type,
    lang: f.lang,
    hideSoldOut: f.hideSoldOut,
    sort: "date",
    page: 1,
    past: false,
  };
}

/** A day is inside the When filter (the calendar dims the others). */
export function inWhen(iso: string, f: Pick<ShowsFilters, "when" | "from" | "to">, now: Date): boolean {
  const w = whenDays(f, now);
  return (!w.from || iso >= w.from) && (!w.to || iso <= w.to);
}

/** The List view address with every calendar filter (the month and day are not kept). */
export function listHrefFromCalendar(f: CalendarFilters): string {
  return showsHref({ ...f, sort: "date", page: 1, past: false }, {}, "/shows");
}

/** The Calendar view address with every List view filter (sort, page and past shows are list-only). */
export function calendarHrefFromList(f: ShowsFilters, now = new Date()): string {
  const shared: ShowsFilters = { ...f, sort: "date", page: 1, past: false };
  return calendarHref({ ...shared, month: defaultMonth(shared, now), day: null }, {}, now);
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
