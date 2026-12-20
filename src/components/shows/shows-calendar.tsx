import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { clockCacheLife } from "@/lib/page-cache-life";
import { ChevronLeft, ChevronRight, InfoIcon } from "../icons";
import { CardPill } from "../badge";
import { PosterImage } from "../placeholder-image";
import { TicketButton } from "../ticket-button";
import { getCities } from "@/lib/data/home";
import {
  getCalendarShows,
  getFirstShowAt,
  getPerformerOptions,
  type PerformerOption,
} from "@/lib/data/shows";
import type { City, ShowRow } from "@/lib/data/types";
import { formatTime } from "@/lib/dates";
import { langOf } from "@/lib/seo";
import {
  isPastShow,
  pastBadge,
  cardActs,
  performerHref,
  showHref,
} from "@/lib/show-display";
import { EndedTag } from "../show-card";
import { DEFAULT_FILTERS } from "@/lib/shows-filters";
import {
  addMonths,
  CALENDAR_CELL_MAX,
  CALENDAR_MONTHS_AHEAD,
  cairoDayIso,
  calendarHref,
  calendarToShowsFilters,
  currentMonth,
  dayHeading,
  groupByDay,
  inWhen,
  listHrefFromCalendar,
  monthKey,
  monthName,
  monthWeeks,
  parseCalendarFilters,
  dayMover,
  firstMonth,
  monthOfDay,
  shortTime,
  type CalendarFilters,
  type YearMonth,
} from "@/lib/shows-calendar";
import {
  FilterPanel,
  PhoneFilters,
  filterChips,
  type FilterCtx,
} from "./filter-panel";
import { FilterLink, FilterNav, FilterResults } from "./filter-nav";
import { listBadge } from "./shows-listing";
import { CalendarDays, DayLink, type DayPanelContent } from "./day-panel";
import { ViewSwitch } from "./view-switch";

type SP = Promise<Record<string, string | string[] | undefined>>;

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type Ctx = {
  f: CalendarFilters;
  now: Date;
  first: YearMonth;
  cities: City[];
  performers: PerformerOption[];
};

const href = (c: Ctx, change: Partial<CalendarFilters> = {}) =>
  calendarHref(c.f, change, c.now);

/** Clear all: no filters, All countries (Dina, 2026-12-18), same month. */
function clearHref(c: Ctx) {
  return calendarHref(
    { ...DEFAULT_FILTERS, country: null, month: c.f.month, day: null },
    {},
    c.now,
  );
}

function Title({ show }: { show: ShowRow }) {
  return <bdi lang={langOf(show.title)}>{show.title}</bdi>;
}

/**
 * The monthly shows calendar (Dina, 2026-12-08): weeks start on Sunday.
 * Same filters and side panel as the List view (Dina, 2026-12-12).
 */
export async function ShowsCalendar({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  // Only the calendar's own keys, in a fixed order, so the saved copy is shared.
  const keys: Record<string, string> = {};
  for (const k of Object.keys(raw)
    .filter((k) => CALENDAR_KEYS.has(k))
    .sort()) {
    const v = raw[k];
    const one = Array.isArray(v) ? v[0] : v;
    if (one !== undefined) keys[k] = one;
  }
  return <CalendarBody raw={keys} />;
}

/** The query keys the calendar reads; anything else is ignored. */
const CALENDAR_KEYS = new Set([
  "month",
  "day",
  "when",
  "from",
  "to",
  "comedian",
  "group",
  "city",
  "in",
  "q",
  "zone",
  "type",
  "lang",
  "soldout",
]);

/**
 * The whole calendar for one set of filters, saved and reused (Dina, 2026-12-16): an hour at
 * most and never past midnight in Cairo, so TONIGHT and past days switch right after 12:00 AM.
 * Admin changes clear it at once (tag "shows").
 */
async function CalendarBody({ raw }: { raw: Record<string, string> }) {
  "use cache";
  const now = new Date();
  cacheLife(clockCacheLife(now));
  cacheTag("shows");
  // The ‹ arrow goes back to the month of the first show on the site (Dina, 2026-12-09).
  const first = firstMonth(now, await getFirstShowAt());
  const f = parseCalendarFilters(raw, now, first);
  const query = calendarToShowsFilters(f, now);
  const [shows, cities, performers] = await Promise.all([
    query ? getCalendarShows(query) : Promise.resolve([] as ShowRow[]),
    getCities(),
    getPerformerOptions(),
  ]);
  const c: Ctx = { f, now, first, cities, performers };
  const fc: FilterCtx = {
    f,
    // Changing a filter closes the picked day.
    href: (change) => href(c, { ...change, day: null }),
    action: "/shows/calendar",
    formSkip: [],
    cities,
    performers,
    lockedCity: false,
    clearHref: clearHref(c),
    pastDates: true,
  };
  const filtered = filterChips(fc).length > 0;
  const byDay = groupByDay(shows);
  const today = cairoDayIso(now);
  const weeks = monthWeeks(f.month);
  const thisMonth = currentMonth(now);
  const isThisMonth = monthKey(f.month) === monthKey(thisMonth);
  const lastMonth = addMonths(thisMonth, CALENDAR_MONTHS_AHEAD);
  const canBack = monthKey(f.month) !== monthKey(first);
  const pastMonth = monthKey(f.month) < monthKey(thisMonth);
  const canNext = monthKey(f.month) !== monthKey(lastMonth);
  const placeName =
    cities.find((x) => x.slug === f.city)?.name ??
    (f.country
      ? (cities.find((x) => x.country_code === f.country)?.country_name ??
        f.country)
      : "all countries");
  // Every day of the month comes with its panel, so a click opens it at once (Dina, 2026-12-08);
  // past days too, their shows dimmed (Dina, 2026-12-09).
  const panelDays = weeks
    .flat()
    .filter((d) => d.inMonth)
    .map((d) => d.iso);
  const panels: Record<string, DayPanelContent> = {};
  const dayHrefs: Record<string, string> = {};
  for (const iso of panelDays) dayHrefs[iso] = href(c, { day: iso });
  for (const iso of panelDays)
    panels[iso] = dayPanel(c, iso, byDay.get(iso) ?? [], placeName, dayHrefs);
  const monthLabel = monthName(f.month);

  const arrow =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-line text-white hover:border-spotlight-yellow md:h-11 md:w-11";
  const arrowOff =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-deep text-plum-line md:h-11 md:w-11";

  return (
    <>
      <section className={`${container} pb-[18px] md:pb-6`}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[56px] md:tracking-[2px]">
            ALL <span className="text-spotlight-yellow">SHOWS</span>
          </h1>
          <ViewSwitch
            view="calendar"
            listHref={listHrefFromCalendar(f)}
            calendarHref={href(c)}
            className="w-full md:w-auto"
          />
        </div>
      </section>

      <FilterNav>
        <div
          className={`${container} flex flex-col pb-8 lg:flex-row lg:items-start lg:gap-6`}
        >
          <FilterPanel c={fc} />
          <div className="flex min-w-0 flex-1 flex-col">
            <PhoneFilters
              c={fc}
              resultLabel={`Show ${shows.length} ${shows.length === 1 ? "show" : "shows"} in ${monthLabel}`}
            />
            <FilterResults>
              <CalendarDays
                panels={panels}
                hrefs={dayHrefs}
                closeHref={href(c, { day: null })}
              >
                <section
                  aria-label="Calendar"
                  className="flex flex-col gap-3 md:gap-2.5"
                >
                  {/* Month and arrows */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex w-full items-center justify-between gap-3 md:w-auto md:justify-start md:gap-3.5">
                      {canBack ? (
                        <FilterLink
                          href={href(c, { month: addMonths(f.month, -1) })}
                          aria-label="Previous month"
                          className={arrow}
                        >
                          <ChevronLeft />
                        </FilterLink>
                      ) : (
                        <span aria-hidden="true" className={arrowOff}>
                          <ChevronLeft />
                        </span>
                      )}
                      <h2
                        className="pt-1.5 text-center font-display text-[26px] leading-none tracking-[1.5px] md:text-[34px]"
                        aria-live="polite"
                      >
                        {monthName(f.month).toUpperCase()}{" "}
                        <span className="text-spotlight-yellow">
                          {f.month.y}
                        </span>
                      </h2>
                      {canNext ? (
                        <FilterLink
                          href={href(c, { month: addMonths(f.month, 1) })}
                          aria-label="Next month"
                          className={arrow}
                        >
                          <ChevronRight />
                        </FilterLink>
                      ) : (
                        <span aria-hidden="true" className={arrowOff}>
                          <ChevronRight />
                        </span>
                      )}
                      <p className="ml-1.5 hidden text-[15px] text-lavender-text md:block">
                        {shows.length} {shows.length === 1 ? "show" : "shows"}{" "}
                        in {placeName}
                        <span className="hidden xl:inline">
                          {" "}
                          · click a day to see its shows
                        </span>
                      </p>
                    </div>
                    <p className="text-[13px] text-lavender-text md:hidden">
                      {shows.length} {shows.length === 1 ? "show" : "shows"} in{" "}
                      {placeName}
                    </p>
                    {(!isThisMonth || (f.day && f.day !== today)) && (
                      <Link
                        href={href(c, { month: thisMonth, day: null })}
                        rel="nofollow"
                        scroll={false}
                        className="inline-flex min-h-11 items-center rounded-button border-2 border-spotlight-yellow px-4 text-sm font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple"
                      >
                        Back to today
                      </Link>
                    )}
                  </div>

                  {/* Desktop month grid: larger cells on computers (Dina, 2026-12-12); click anywhere on a day to open its panel */}
                  <div className="hidden grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 md:grid lg:gap-2">
                    {WEEKDAYS.map((d) => (
                      <div
                        key={d}
                        aria-hidden="true"
                        className="pb-0.5 text-center text-[12px] font-extrabold tracking-[1px] text-lavender-text lg:text-[13px]"
                      >
                        {d}
                      </div>
                    ))}
                    {weeks.flat().map((d) => {
                      if (!d.inMonth) {
                        return (
                          <div
                            key={d.iso}
                            aria-hidden="true"
                            className="h-[92px] rounded-[12px] border-2 border-dashed border-plum-deep p-2 text-[14px] font-extrabold text-plum-line lg:h-[132px] lg:p-2.5 lg:text-[16px]"
                          >
                            {d.day}
                          </div>
                        );
                      }
                      const list = byDay.get(d.iso) ?? [];
                      const past = d.iso < today;
                      const isToday = d.iso === today;
                      // Days outside the When filter are dimmed (Dina, 2026-12-12).
                      const outside = !inWhen(d.iso, f, now);
                      const shown =
                        list.length > CALENDAR_CELL_MAX
                          ? list.slice(0, CALENDAR_CELL_MAX - 1)
                          : list;
                      const h = dayHeading(d.iso);
                      // Past days keep their shows, dimmed, and open their panel like any day (Dina, 2026-12-09).
                      const box = `flex h-[92px] min-w-0 flex-col gap-1 overflow-hidden rounded-[12px] border-2 p-2 lg:h-[132px] lg:p-2.5 ${
                        isToday
                          ? "border-laugh-pink bg-radar-plum"
                          : past
                            ? "border-transparent bg-plum-deep"
                            : "border-transparent bg-radar-plum"
                      } ${outside ? "opacity-40" : ""} data-picked:border-spotlight-yellow data-picked:bg-plum-deep`;
                      const top = (
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[14px] leading-none font-extrabold lg:text-[16px] ${past ? "text-lavender-text/60" : ""}`}
                          >
                            {d.day}
                          </span>
                          {isToday && (
                            <span className="rounded-full bg-laugh-pink px-2 py-0.5 text-[10px] font-extrabold tracking-[0.5px]">
                              TONIGHT
                            </span>
                          )}
                        </div>
                      );
                      return (
                        <DayLink
                          key={d.iso}
                          iso={d.iso}
                          href={href(c, { day: d.iso })}
                          label={`${h.weekday} ${h.date}, ${list.length} ${list.length === 1 ? "show" : "shows"}`}
                          className={`${box} hover:border-spotlight-yellow`}
                        >
                          {top}
                          {shown.map((s) => (
                            <span
                              key={s.id}
                              className={`flex min-w-0 gap-1.5 rounded-[7px] bg-radar-purple px-1.5 py-[3px] text-[12px] leading-tight whitespace-nowrap lg:py-1 lg:text-[13px] ${past ? "opacity-50" : ""}`}
                            >
                              <span
                                className={`shrink-0 font-extrabold ${past ? "text-lavender-text" : "text-spotlight-yellow"}`}
                              >
                                {shortTime(new Date(s.starts_at))}
                              </span>
                              {/* dir="auto": an Arabic title is cut at its end (left), not its start */}
                              <span
                                dir="auto"
                                className="truncate text-left font-bold"
                              >
                                <Title show={s} />
                              </span>
                            </span>
                          ))}
                          {list.length > shown.length && (
                            <span
                              className={`pl-1 text-[12px] font-extrabold lg:text-[13px] ${past ? "text-lavender-text/60" : "text-spotlight-yellow"}`}
                            >
                              +{list.length - shown.length} more
                            </span>
                          )}
                        </DayLink>
                      );
                    })}
                  </div>

                  {/* Phone month grid: one dot per show (up to 3), tap a day to open its panel */}
                  <div className="grid grid-cols-7 gap-0.5 rounded-[18px] bg-radar-plum px-1.5 pt-2.5 pb-2 md:hidden">
                    {WEEKDAYS.map((d) => (
                      <div
                        key={d}
                        aria-hidden="true"
                        className="pb-1.5 text-center text-[11px] font-extrabold text-lavender-text"
                      >
                        {d[0]}
                      </div>
                    ))}
                    {weeks.flat().map((d) => {
                      const list = d.inMonth ? (byDay.get(d.iso) ?? []) : [];
                      const past = d.iso < today;
                      const isToday = d.iso === today;
                      const dots = (
                        <span
                          aria-hidden="true"
                          className="flex h-1.5 gap-[3px]"
                        >
                          {list.slice(0, 3).map((s) => (
                            <i
                              key={s.id}
                              className={`h-1.5 w-1.5 rounded-full ${isToday ? "bg-laugh-pink" : past ? "bg-lavender-text/60" : "bg-spotlight-yellow"} group-data-picked:bg-radar-purple`}
                            />
                          ))}
                        </span>
                      );
                      const box = `group flex h-12 flex-col items-center gap-1 rounded-xl pt-1.5 text-[15px] font-extrabold ${
                        isToday
                          ? "ring-2 ring-laugh-pink ring-inset"
                          : past
                            ? "text-lavender-text/60"
                            : ""
                      } ${d.inMonth && !inWhen(d.iso, f, now) ? "opacity-40" : ""} data-picked:bg-spotlight-yellow data-picked:text-radar-purple data-picked:ring-0`;
                      if (!d.inMonth) {
                        return (
                          <span
                            key={d.iso}
                            aria-hidden="true"
                            className={`${box} text-plum-line`}
                          >
                            {d.day}
                          </span>
                        );
                      }
                      const h = dayHeading(d.iso);
                      return (
                        <DayLink
                          key={d.iso}
                          iso={d.iso}
                          href={href(c, { day: d.iso })}
                          label={`${h.weekday} ${h.date}, ${list.length} ${list.length === 1 ? "show" : "shows"}`}
                          className={box}
                        >
                          {d.day}
                          {dots}
                        </DayLink>
                      );
                    })}
                  </div>

                  {shows.length === 0 && (
                    <div className="flex flex-col items-start gap-3 rounded-card bg-radar-plum p-5 md:flex-row md:items-center md:justify-between md:px-6 md:py-4">
                      <p className="font-display text-[20px] md:text-[24px]">
                        {pastMonth
                          ? "No shows this month"
                          : "Nothing on the radar this month"}
                      </p>
                      {filtered ? (
                        <Link
                          href={clearHref(c)}
                          rel="nofollow"
                          scroll={false}
                          className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-2.5 font-extrabold text-radar-purple hover:bg-white"
                        >
                          Clear all
                        </Link>
                      ) : (
                        canNext && (
                          <Link
                            href={href(c, { month: addMonths(f.month, 1) })}
                            rel="nofollow"
                            scroll={false}
                            className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-2.5 font-extrabold text-radar-purple hover:bg-white"
                          >
                            See next month
                          </Link>
                        )
                      )}
                    </div>
                  )}
                </section>
              </CalendarDays>
            </FilterResults>
          </div>
        </div>
      </FilterNav>
    </>
  );
}

/** The panel for one day: heading, ‹ day | current day | day › mover, and the day's shows. */
function dayPanel(
  c: Ctx,
  day: string,
  shows: ShowRow[],
  placeName: string,
  dayHrefs: Record<string, string>,
): DayPanelContent {
  const h = dayHeading(day);
  const { prev, next } = dayMover(day, c.now, c.first);
  const pastDay = day < cairoDayIso(c.now);
  const short = (iso: string) => {
    const x = dayHeading(iso);
    return `${x.weekday.slice(0, 3)} ${Number(iso.slice(8))}`;
  };
  const step =
    "flex min-h-11 flex-1 items-center justify-center gap-1 rounded-[10px] border-2 px-2 text-[14px] font-extrabold whitespace-nowrap";
  const stepLink = `${step} border-plum-line hover:border-spotlight-yellow`;
  // A day in this month opens in place; a day in the next or last month loads that month.
  const move = (iso: string, children: React.ReactNode) =>
    dayHrefs[iso] ? (
      <DayLink iso={iso} href={dayHrefs[iso]} className={stepLink}>
        {children}
      </DayLink>
    ) : (
      <Link
        href={href(c, { month: monthOfDay(iso), day: iso })}
        rel="nofollow"
        scroll={false}
        className={stepLink}
      >
        {children}
      </Link>
    );
  return {
    header: (
      <>
        <h2
          id="day-panel-title"
          className="pt-1 font-display text-[26px] leading-none tracking-[1px] md:text-[30px]"
        >
          <span className="md:hidden">
            {h.weekday.slice(0, 3).toUpperCase()}
          </span>
          <span className="hidden md:inline">{h.weekday.toUpperCase()}</span>{" "}
          <span className="text-spotlight-yellow">
            {h.short.split(" ").slice(1).join(" ").toUpperCase()}
          </span>
        </h2>
        <p className="pt-1.5 text-[15px] text-lavender-text">
          {shows.length === 0
            ? "No shows on this day"
            : `${shows.length} ${shows.length === 1 ? "show" : "shows"} in ${placeName}`}
        </p>
        {pastDay && shows.length > 0 && (
          <p className="pt-1 text-[14px] font-bold text-lavender-text">
            This day has passed. These shows already happened.
          </p>
        )}
      </>
    ),
    mover: (
      <nav aria-label="Days" className="flex gap-2">
        {prev ? (
          move(
            prev,
            <>
              <span aria-hidden="true">‹</span> {short(prev)}
            </>,
          )
        ) : (
          <span
            aria-hidden="true"
            className={`${step} border-plum-deep text-plum-line`}
          />
        )}
        <span
          className={`${step} border-spotlight-yellow bg-spotlight-yellow text-radar-purple`}
        >
          {short(day)}
        </span>
        {next ? (
          move(
            next,
            <>
              {short(next)} <span aria-hidden="true">›</span>
            </>,
          )
        ) : (
          <span
            aria-hidden="true"
            className={`${step} border-plum-deep text-plum-line`}
          />
        )}
      </nav>
    ),
    body:
      shows.length === 0 ? (
        <p className="pt-2 text-[15px] text-lavender-text">
          Nothing on the radar this day. Try the next day.
        </p>
      ) : (
        shows.map((s) => <PanelShow key={s.id} show={s} now={c.now} />)
      ),
  };
}

/**
 * One show in the day panel: small poster, time, title, performer, venue, tickets and details.
 * A past show (Dina, 2026-12-09): grey poster and time, ENDED tag in place of the ticket button.
 */
function PanelShow({ show, now }: { show: ShowRow; now: Date }) {
  const past = isPastShow(show, now);
  const badge = past ? pastBadge(show) : listBadge(show);
  const performer = performerHref(show);
  // Only comedians, never a group, club or organiser (Dina, 2026-12-18).
  const acts = cardActs(show);
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");
  return (
    <article
      className={`flex gap-3.5 rounded-[18px] p-3 ${past ? "bg-plum-deep" : "bg-radar-plum"}`}
    >
      <div className="relative shrink-0">
        {/* Phones: the tall poster (3:4), shown whole (Dina, 2026-12-17). Computer: small square. */}
        <div className="md:hidden">
          <PosterImage
            src={show.poster_tall_url ?? show.poster_url}
            alt=""
            iconSize={32}
            tall
            className={`h-[120px] w-[90px] rounded-xl ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        <div className="hidden md:block">
          <PosterImage
            src={show.poster_url}
            alt=""
            iconSize={32}
            phoneCrop
            className={`h-[96px] w-[96px] rounded-xl ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        {badge && (
          <span className="absolute bottom-1 left-1 max-w-[82px] md:max-w-[88px]">
            <CardPill tone={badge.tone} icon={badge.icon} tiny>
              {badge.label}
            </CardPill>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`self-start rounded-[7px] px-2 py-[3px] text-[13px] leading-none font-extrabold ${
            past
              ? "bg-plum-line text-lavender"
              : "bg-spotlight-yellow text-radar-purple"
          }`}
        >
          {formatTime(new Date(show.starts_at))}
        </span>
        <h3
          className="truncate pt-1 text-[17px] font-extrabold"
          title={show.title}
        >
          <Link href={showHref(show)} className="hover:underline">
            <Title show={show} />
          </Link>
        </h3>
        {(acts.lead || acts.rest.length > 0) && (
          <p className="truncate text-[14px] font-bold" title={[acts.lead, ...acts.rest].filter(Boolean).join(", ")}>
            {acts.lead &&
              (performer ? (
                <Link
                  href={performer}
                  className="underline decoration-white/45 underline-offset-[3px] hover:decoration-white"
                >
                  {acts.lead}
                </Link>
              ) : (
                acts.lead
              ))}
            {acts.rest.length > 0 && `${acts.lead ? ", " : ""}${acts.rest.join(", ")}`}
          </p>
        )}
        {place && (
          <p className="truncate text-[14px] text-lavender-text" title={place}>
            {place}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2">
          {past ? (
            <EndedTag />
          ) : (
            <TicketButton show={show} outline shortLabels />
          )}
          <Link
            href={showHref(show)}
            aria-label={`More details about ${show.title}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white"
          >
            <InfoIcon size={18} />
            More details
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ShowsCalendarSkeleton() {
  return (
    <div
      className={`${container} flex flex-col gap-4 pb-10`}
      aria-busy="true"
      aria-label="Loading calendar"
    >
      <div className="h-12 w-64 rounded-lg bg-radar-plum md:h-14" />
      <div className="flex gap-7">
        <div className="hidden h-[640px] w-[300px] shrink-0 rounded-[20px] bg-radar-plum lg:block" />
        <div className="h-[340px] min-w-0 flex-1 animate-pulse rounded-[18px] bg-radar-plum md:h-[640px] lg:h-[860px]" />
      </div>
    </div>
  );
}
