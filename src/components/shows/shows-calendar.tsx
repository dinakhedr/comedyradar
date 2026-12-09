import Link from "next/link";
import { ChevronLeft, ChevronRight, InfoIcon } from "../icons";
import { CardPill } from "../badge";
import { PosterImage } from "../placeholder-image";
import { TicketButton } from "../ticket-button";
import { getCities } from "@/lib/data/home";
import { getCalendarShows, getFirstShowAt, getPerformerOptions, type PerformerOption } from "@/lib/data/shows";
import type { City, ShowRow } from "@/lib/data/types";
import { countriesOf, flagOf } from "@/lib/countries";
import { formatTime } from "@/lib/dates";
import { langOf } from "@/lib/seo";
import { isPastShow, pastBadge, performerHref, showHref } from "@/lib/show-display";
import { EndedTag } from "../show-card";
import { LANGUAGE_OPTIONS, TYPE_OPTIONS } from "@/lib/shows-filters";
import {
  addMonths,
  CALENDAR_CELL_MAX,
  CALENDAR_DEFAULT_COUNTRY,
  CALENDAR_MONTHS_AHEAD,
  cairoDayIso,
  calendarHref,
  calendarToShowsFilters,
  currentMonth,
  dayHeading,
  groupByDay,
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
import { FilterSheet, NavSelect, type NavOption } from "./nav-controls";
import { listBadge } from "./shows-listing";
import { CalendarDays, DayLink, type DayPanelContent } from "./day-panel";
import { PerformerSearch } from "./performer-search";
import { ViewSwitch } from "./view-switch";

type SP = Promise<Record<string, string | string[] | undefined>>;

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const rowLabel = "w-16 shrink-0 text-[13px] font-extrabold tracking-[1px] text-lavender-text";
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type Ctx = { f: CalendarFilters; now: Date; first: YearMonth; cities: City[]; performers: PerformerOption[] };

const href = (c: Ctx, change: Partial<CalendarFilters> = {}) => calendarHref(c.f, change, c.now);

function CountryControl({ c, id }: { c: Ctx; id: string }) {
  const options: NavOption[] = [
    { value: "all", label: "🌍 All countries", href: href(c, { country: null, city: null, day: null }) },
    ...countriesOf(c.cities).map((x) => ({
      value: x.code,
      label: `${flagOf(x.code)} ${x.name}`,
      href: href(c, { country: x.code, city: null, day: null }),
    })),
  ];
  return <NavSelect id={id} label="Country" value={c.f.country ?? "all"} options={options} className="md:w-auto" />;
}

function CityControl({ c, id }: { c: Ctx; id: string }) {
  const cities = c.f.country ? c.cities.filter((x) => x.country_code === c.f.country) : c.cities;
  const options: NavOption[] = [
    { value: "", label: "All cities", href: href(c, { city: null, day: null }) },
    ...cities.map((city) => ({
      value: city.slug,
      label: city.name,
      href: href(c, { city: city.slug, country: city.country_code, day: null }),
      group: c.f.country ? undefined : city.country_name,
    })),
  ];
  return <NavSelect id={id} label="City" value={c.f.city ?? ""} options={options} className="md:w-auto" />;
}

function MoreControls({ c, idPrefix }: { c: Ctx; idPrefix: string }) {
  const performerValue = c.f.comedian ? `comedian:${c.f.comedian}` : c.f.group ? `group:${c.f.group}` : "";
  const performerOptions: NavOption[] = [
    { value: "", label: "Performer: All", href: href(c, { comedian: null, group: null, day: null }) },
    ...c.performers.map((p) => ({
      value: `${p.kind}:${p.slug}`,
      label: p.name,
      group: p.kind === "group" ? "Groups" : "Comedians",
      href: href(c, p.kind === "group" ? { group: p.slug, comedian: null, day: null } : { comedian: p.slug, group: null, day: null }),
    })),
  ];
  if (performerValue && !performerOptions.some((o) => o.value === performerValue)) {
    performerOptions.push({ value: performerValue, label: (c.f.comedian ?? c.f.group)!, href: href(c) });
  }
  return (
    <>
      <PerformerSearch id={`${idPrefix}-performer`} value={performerValue} options={performerOptions} className="md:w-[230px]" />
      <NavSelect
        id={`${idPrefix}-type`}
        label="Comedians or groups"
        value={c.f.type}
        options={TYPE_OPTIONS.map((t) => ({
          value: t.value,
          label: t.value === "all" ? "Comedians or groups" : t.label,
          href: href(c, { type: t.value, day: null }),
        }))}
        className="md:w-auto"
      />
      <NavSelect
        id={`${idPrefix}-lang`}
        label="Language"
        value={c.f.lang ?? ""}
        options={[
          { value: "", label: "Language: Any", href: href(c, { lang: null, day: null }) },
          ...LANGUAGE_OPTIONS.map((l) => ({ value: l.value, label: l.label, href: href(c, { lang: l.value, day: null }) })),
        ]}
        className="md:w-auto"
      />
    </>
  );
}

/** Filters other than the default (Egypt, nothing else) are set. */
function isFiltered(f: CalendarFilters) {
  return f.country !== CALENDAR_DEFAULT_COUNTRY || !!f.city || !!f.comedian || !!f.group || f.type !== "all" || !!f.lang;
}

function clearHref(c: Ctx) {
  return href(c, { country: CALENDAR_DEFAULT_COUNTRY, city: null, comedian: null, group: null, type: "all", lang: null, day: null });
}

function Title({ show }: { show: ShowRow }) {
  return <bdi lang={langOf(show.title)}>{show.title}</bdi>;
}

/** The monthly shows calendar (Dina, 2026-12-08): weeks start on Sunday, Egypt by default. */
export async function ShowsCalendar({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const now = new Date();
  // The ‹ arrow goes back to the month of the first show on the site (Dina, 2026-12-09).
  const first = firstMonth(now, await getFirstShowAt());
  const f = parseCalendarFilters(raw, now, first);
  const [shows, cities, performers] = await Promise.all([
    getCalendarShows(calendarToShowsFilters(f)),
    getCities(),
    getPerformerOptions(),
  ]);
  const c: Ctx = { f, now, first, cities, performers };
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
    (f.country ? cities.find((x) => x.country_code === f.country)?.country_name ?? f.country : "all countries");
  // Every day of the month comes with its panel, so a click opens it at once (Dina, 2026-12-08);
  // past days too, their shows dimmed (Dina, 2026-12-09).
  const panelDays = weeks.flat().filter((d) => d.inMonth).map((d) => d.iso);
  const panels: Record<string, DayPanelContent> = {};
  const dayHrefs: Record<string, string> = {};
  for (const iso of panelDays) dayHrefs[iso] = href(c, { day: iso });
  for (const iso of panelDays) panels[iso] = dayPanel(c, iso, byDay.get(iso) ?? [], placeName, dayHrefs);
  const mobileCount = [!!f.city, !!(f.comedian || f.group), f.type !== "all", !!f.lang].filter(Boolean).length;

  const arrow =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-line text-white hover:border-spotlight-yellow md:h-11 md:w-11";
  const arrowOff = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-deep text-plum-line md:h-11 md:w-11";

  return (
    <>
      <section className={`${container} flex flex-col gap-3 pb-[18px] md:pb-4`}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[44px] md:tracking-[2px]">
            ALL <span className="text-spotlight-yellow">SHOWS</span>
          </h1>
          <ViewSwitch view="calendar" listHref={listHrefFromCalendar(f)} calendarHref={href(c)} className="w-full md:w-auto" />
        </div>
      </section>

      {/* Desktop filters: one row (Dina, 2026-12-08) */}
      <section aria-label="Filters" className={`${container} hidden pb-4 md:block`}>
        <div className="flex flex-wrap items-center gap-2.5 rounded-[20px] bg-radar-plum px-[18px] py-3 xl:flex-nowrap">
          <CountryControl c={c} id="d-country" />
          <CityControl c={c} id="d-city" />
          <MoreControls c={c} idPrefix="d" />
          {isFiltered(f) && (
            <Link href={clearHref(c)} scroll={false} className="ml-auto min-h-11 shrink-0 px-1 py-2.5 text-[15px] font-extrabold whitespace-nowrap text-spotlight-yellow underline hover:text-white">
              Clear all
            </Link>
          )}
        </div>
      </section>

      {/* Mobile filters */}
      <section aria-label="Filters" className={`${container} flex gap-2 pb-4 md:hidden`}>
        <CountryControl c={c} id="m-country" />
        <div className="flex w-[130px] shrink-0">
          <FilterSheet count={mobileCount}>
            <div role="group" aria-label="Where" className="flex flex-col gap-2.5">
              <span className={rowLabel}>CITY</span>
              <CityControl c={c} id="m-city" />
            </div>
            <div role="group" aria-label="More filters" className="flex flex-col gap-2.5">
              <span className={rowLabel}>MORE</span>
              <MoreControls c={c} idPrefix="m" />
            </div>
            {isFiltered(f) && (
              <Link href={clearHref(c)} scroll={false} className="self-start py-2 text-[15px] font-extrabold text-spotlight-yellow underline">
                Clear all
              </Link>
            )}
          </FilterSheet>
        </div>
      </section>

      <CalendarDays panels={panels} hrefs={dayHrefs} closeHref={href(c, { day: null })}>
      <section aria-label="Calendar" className={`${container} flex flex-col gap-3 pb-8 md:gap-2.5`}>
        {/* Month and arrows */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex w-full items-center justify-between gap-3 md:w-auto md:justify-start md:gap-3.5">
            {canBack ? (
              <Link href={href(c, { month: addMonths(f.month, -1) })} scroll={false} aria-label="Previous month" className={arrow}>
                <ChevronLeft />
              </Link>
            ) : (
              <span aria-hidden="true" className={arrowOff}>
                <ChevronLeft />
              </span>
            )}
            <h2 className="pt-1.5 text-center font-display text-[26px] leading-none tracking-[1.5px] md:text-[34px]" aria-live="polite">
              {monthName(f.month).toUpperCase()} <span className="text-spotlight-yellow">{f.month.y}</span>
            </h2>
            {canNext ? (
              <Link href={href(c, { month: addMonths(f.month, 1) })} scroll={false} aria-label="Next month" className={arrow}>
                <ChevronRight />
              </Link>
            ) : (
              <span aria-hidden="true" className={arrowOff}>
                <ChevronRight />
              </span>
            )}
            <p className="ml-1.5 hidden text-[15px] text-lavender-text md:block">
              {shows.length} {shows.length === 1 ? "show" : "shows"} in {placeName} · click a day to see its shows
            </p>
          </div>
          <p className="text-[13px] text-lavender-text md:hidden">
            {shows.length} {shows.length === 1 ? "show" : "shows"} in {placeName}
          </p>
          {(!isThisMonth || (f.day && f.day !== today)) && (
            <Link
              href={href(c, { month: thisMonth, day: null })}
              scroll={false}
              className="inline-flex min-h-11 items-center rounded-button border-2 border-spotlight-yellow px-4 text-sm font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple"
            >
              Back to today
            </Link>
          )}
        </div>

        {/* Desktop month grid (compact, fits one screen): click anywhere on a day to open its panel */}
        <div className="hidden grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 md:grid">
          {WEEKDAYS.map((d) => (
            <div key={d} aria-hidden="true" className="pb-0.5 text-center text-[12px] font-extrabold tracking-[1px] text-lavender-text">
              {d}
            </div>
          ))}
          {weeks.flat().map((d) => {
            if (!d.inMonth) {
              return (
                <div key={d.iso} aria-hidden="true" className="h-[92px] rounded-[12px] border-2 border-dashed border-plum-deep p-2 text-[14px] font-extrabold text-plum-line">
                  {d.day}
                </div>
              );
            }
            const list = byDay.get(d.iso) ?? [];
            const past = d.iso < today;
            const isToday = d.iso === today;
            const shown = list.length > CALENDAR_CELL_MAX ? list.slice(0, CALENDAR_CELL_MAX - 1) : list;
            const h = dayHeading(d.iso);
            // Past days keep their shows, dimmed, and open their panel like any day (Dina, 2026-12-09).
            const box = `flex h-[92px] min-w-0 flex-col gap-1 overflow-hidden rounded-[12px] border-2 p-2 ${
              isToday ? "border-laugh-pink bg-radar-plum" : past ? "border-transparent bg-plum-deep" : "border-transparent bg-radar-plum"
            } data-picked:border-spotlight-yellow data-picked:bg-plum-deep`;
            const top = (
              <div className="flex items-center justify-between">
                <span className={`text-[14px] leading-none font-extrabold ${past ? "text-lavender-text/60" : ""}`}>{d.day}</span>
                {isToday && <span className="rounded-full bg-laugh-pink px-2 py-0.5 text-[10px] font-extrabold tracking-[0.5px]">TONIGHT</span>}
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
                    className={`flex min-w-0 gap-1.5 rounded-[7px] bg-radar-purple px-1.5 py-[3px] text-[12px] leading-tight whitespace-nowrap ${past ? "opacity-50" : ""}`}
                  >
                    <span className={`shrink-0 font-extrabold ${past ? "text-lavender-text" : "text-spotlight-yellow"}`}>{shortTime(new Date(s.starts_at))}</span>
                    {/* dir="auto": an Arabic title is cut at its end (left), not its start */}
                    <span dir="auto" className="truncate text-left font-bold">
                      <Title show={s} />
                    </span>
                  </span>
                ))}
                {list.length > shown.length && (
                  <span className={`pl-1 text-[12px] font-extrabold ${past ? "text-lavender-text/60" : "text-spotlight-yellow"}`}>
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
            <div key={d} aria-hidden="true" className="pb-1.5 text-center text-[11px] font-extrabold text-lavender-text">
              {d[0]}
            </div>
          ))}
          {weeks.flat().map((d) => {
            const list = d.inMonth ? byDay.get(d.iso) ?? [] : [];
            const past = d.iso < today;
            const isToday = d.iso === today;
            const dots = (
              <span aria-hidden="true" className="flex h-1.5 gap-[3px]">
                {list.slice(0, 3).map((s) => (
                  <i
                    key={s.id}
                    className={`h-1.5 w-1.5 rounded-full ${isToday ? "bg-laugh-pink" : past ? "bg-lavender-text/60" : "bg-spotlight-yellow"} group-data-picked:bg-radar-purple`}
                  />
                ))}
              </span>
            );
            const box = `group flex h-12 flex-col items-center gap-1 rounded-xl pt-1.5 text-[15px] font-extrabold ${
              isToday ? "ring-2 ring-laugh-pink ring-inset" : past ? "text-lavender-text/60" : ""
            } data-picked:bg-spotlight-yellow data-picked:text-radar-purple data-picked:ring-0`;
            if (!d.inMonth) {
              return (
                <span key={d.iso} aria-hidden="true" className={`${box} text-plum-line`}>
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
            <p className="font-display text-[20px] md:text-[24px]">{pastMonth ? "No shows this month" : "Nothing on the radar this month"}</p>
            {isFiltered(f) ? (
              <Link href={clearHref(c)} scroll={false} className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-2.5 font-extrabold text-radar-purple hover:bg-white">
                Clear all
              </Link>
            ) : (
              canNext && (
                <Link
                  href={href(c, { month: addMonths(f.month, 1) })}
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
    </>
  );
}

/** The panel for one day: heading, ‹ day | current day | day › mover, and the day's shows. */
function dayPanel(c: Ctx, day: string, shows: ShowRow[], placeName: string, dayHrefs: Record<string, string>): DayPanelContent {
  const h = dayHeading(day);
  const { prev, next } = dayMover(day, c.now, c.first);
  const pastDay = day < cairoDayIso(c.now);
  const short = (iso: string) => {
    const x = dayHeading(iso);
    return `${x.weekday.slice(0, 3)} ${Number(iso.slice(8))}`;
  };
  const step = "flex min-h-11 flex-1 items-center justify-center gap-1 rounded-[10px] border-2 px-2 text-[14px] font-extrabold whitespace-nowrap";
  const stepLink = `${step} border-plum-line hover:border-spotlight-yellow`;
  // A day in this month opens in place; a day in the next or last month loads that month.
  const move = (iso: string, children: React.ReactNode) =>
    dayHrefs[iso] ? (
      <DayLink iso={iso} href={dayHrefs[iso]} className={stepLink}>
        {children}
      </DayLink>
    ) : (
      <Link href={href(c, { month: monthOfDay(iso), day: iso })} scroll={false} className={stepLink}>
        {children}
      </Link>
    );
  return {
    header: (
      <>
        <h2 id="day-panel-title" className="pt-1 font-display text-[26px] leading-none tracking-[1px] md:text-[30px]">
          <span className="md:hidden">{h.weekday.slice(0, 3).toUpperCase()}</span>
          <span className="hidden md:inline">{h.weekday.toUpperCase()}</span>{" "}
          <span className="text-spotlight-yellow">{h.short.split(" ").slice(1).join(" ").toUpperCase()}</span>
        </h2>
        <p className="pt-1.5 text-[15px] text-lavender-text">
          {shows.length === 0 ? "No shows on this day" : `${shows.length} ${shows.length === 1 ? "show" : "shows"} in ${placeName}`}
        </p>
        {pastDay && shows.length > 0 && (
          <p className="pt-1 text-[14px] font-bold text-lavender-text">This day has passed. These shows already happened.</p>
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
          <span aria-hidden="true" className={`${step} border-plum-deep text-plum-line`} />
        )}
        <span className={`${step} border-spotlight-yellow bg-spotlight-yellow text-radar-purple`}>{short(day)}</span>
        {next ? (
          move(
            next,
            <>
              {short(next)} <span aria-hidden="true">›</span>
            </>,
          )
        ) : (
          <span aria-hidden="true" className={`${step} border-plum-deep text-plum-line`} />
        )}
      </nav>
    ),
    body:
      shows.length === 0 ? (
        <p className="pt-2 text-[15px] text-lavender-text">Nothing on the radar this day. Try the next day.</p>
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
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");
  return (
    <article className={`flex gap-3.5 rounded-[18px] p-3 ${past ? "bg-plum-deep" : "bg-radar-plum"}`}>
      <div className="relative shrink-0">
        <PosterImage
          src={show.poster_url}
          alt=""
          iconSize={32}
          phoneCrop
          className={`h-[84px] w-[84px] rounded-xl md:h-[96px] md:w-[96px] ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
        />
        {badge && (
          <span className="absolute bottom-1 left-1 max-w-[76px] md:max-w-[88px]">
            <CardPill tone={badge.tone} icon={badge.icon} tiny>
              {badge.label}
            </CardPill>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`self-start rounded-[7px] px-2 py-[3px] text-[13px] leading-none font-extrabold ${
            past ? "bg-plum-line text-lavender" : "bg-spotlight-yellow text-radar-purple"
          }`}
        >
          {formatTime(new Date(show.starts_at))}
        </span>
        <h3 className="truncate pt-1 text-[17px] font-extrabold" title={show.title}>
          <Link href={showHref(show)} className="hover:underline">
            <Title show={show} />
          </Link>
        </h3>
        {show.headliner_name && (
          <p className="truncate text-[14px] font-bold">
            {performer ? (
              <Link href={performer} className="underline decoration-white/45 underline-offset-[3px] hover:decoration-white">
                {show.headliner_name}
              </Link>
            ) : (
              show.headliner_name
            )}
          </p>
        )}
        {place && (
          <p className="truncate text-[14px] text-lavender-text" title={place}>
            {place}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2">
          {past ? <EndedTag /> : <TicketButton show={show} outline shortLabels />}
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
    <div className={`${container} flex flex-col gap-4 pb-10`} aria-busy="true" aria-label="Loading calendar">
      <div className="h-12 w-64 rounded-lg bg-radar-plum md:h-14" />
      <div className="hidden h-[76px] rounded-[20px] bg-radar-plum md:block" />
      <div className="h-[340px] animate-pulse rounded-[18px] bg-radar-plum md:h-[700px]" />
    </div>
  );
}
