import Link from "next/link";
import { ChevronLeft, ChevronRight } from "../icons";
import { ShowCard } from "../show-card";
import { getCities } from "@/lib/data/home";
import { getCalendarShows, getPerformerOptions, type PerformerOption } from "@/lib/data/shows";
import type { City, ShowRow } from "@/lib/data/types";
import { countriesOf, flagOf } from "@/lib/countries";
import { langOf } from "@/lib/seo";
import { showHref } from "@/lib/show-display";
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
  pickDay,
  shortTime,
  type CalendarFilters,
} from "@/lib/shows-calendar";
import { FilterSheet, NavSelect, type NavOption } from "./nav-controls";
import { listBadge } from "./shows-listing";
import { ViewSwitch } from "./view-switch";

type SP = Promise<Record<string, string | string[] | undefined>>;

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const rowLabel = "w-16 shrink-0 text-[13px] font-extrabold tracking-[1px] text-lavender-text";
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

type Ctx = { f: CalendarFilters; now: Date; cities: City[]; performers: PerformerOption[] };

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
      <NavSelect id={`${idPrefix}-performer`} label="Performer" value={performerValue} options={performerOptions} className="md:w-auto" />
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
  const f = parseCalendarFilters(raw, now);
  const [shows, cities, performers] = await Promise.all([
    getCalendarShows(calendarToShowsFilters(f)),
    getCities(),
    getPerformerOptions(),
  ]);
  const c: Ctx = { f, now, cities, performers };
  const byDay = groupByDay(shows);
  const today = cairoDayIso(now);
  const picked = pickDay(f, byDay, now);
  const pickedShows = picked ? byDay.get(picked) ?? [] : [];
  const weeks = monthWeeks(f.month);
  const thisMonth = currentMonth(now);
  const isThisMonth = monthKey(f.month) === monthKey(thisMonth);
  const lastMonth = addMonths(thisMonth, CALENDAR_MONTHS_AHEAD);
  const canBack = !isThisMonth;
  const canNext = monthKey(f.month) !== monthKey(lastMonth);
  const placeName =
    cities.find((x) => x.slug === f.city)?.name ??
    (f.country ? cities.find((x) => x.country_code === f.country)?.country_name ?? f.country : "all countries");
  const mobileCount = [!!f.city, !!(f.comedian || f.group), f.type !== "all", !!f.lang].filter(Boolean).length;
  const heading = picked ? dayHeading(picked) : null;

  const arrow =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-line text-white hover:border-spotlight-yellow md:h-11 md:w-11";
  const arrowOff = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-plum-deep text-plum-line md:h-11 md:w-11";

  return (
    <>
      <section className={`${container} flex flex-col gap-3 pb-[18px] md:pb-6`}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[56px] md:tracking-[2px]">
            ALL <span className="text-spotlight-yellow">SHOWS</span>
          </h1>
          <ViewSwitch view="calendar" listHref={listHrefFromCalendar(f)} calendarHref={href(c)} className="w-full md:w-auto" />
        </div>
      </section>

      {/* Desktop filters */}
      <section aria-label="Filters" className={`${container} hidden pb-6 md:block`}>
        <div className="flex flex-wrap items-center gap-2.5 rounded-[20px] bg-radar-plum px-[22px] py-4">
          <div role="group" aria-label="Where" className="flex flex-wrap items-center gap-2.5">
            <span className={rowLabel}>WHERE</span>
            <CountryControl c={c} id="d-country" />
            <CityControl c={c} id="d-city" />
          </div>
          <div role="group" aria-label="More filters" className="flex flex-wrap items-center gap-2.5 lg:ml-4">
            <span className={rowLabel}>MORE</span>
            <MoreControls c={c} idPrefix="d" />
          </div>
          {isFiltered(f) && (
            <Link href={clearHref(c)} scroll={false} className="ml-auto min-h-11 px-1 py-2.5 text-[15px] font-extrabold text-spotlight-yellow underline hover:text-white">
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

      <section aria-label="Calendar" className={`${container} flex flex-col gap-3 pb-6 md:gap-3.5`}>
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
              {shows.length} {shows.length === 1 ? "show" : "shows"} in {placeName}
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

        {/* Desktop month grid: up to 3 shows a day, then "+N more" */}
        <div className="hidden grid-cols-[repeat(7,minmax(0,1fr))] gap-1.5 md:grid">
          {WEEKDAYS.map((d) => (
            <div key={d} aria-hidden="true" className="py-1 text-center text-[13px] font-extrabold tracking-[1px] text-lavender-text">
              {d}
            </div>
          ))}
          {weeks.flat().map((d) => {
            if (!d.inMonth) {
              return (
                <div key={d.iso} aria-hidden="true" className="min-h-[124px] rounded-[14px] border-2 border-dashed border-plum-deep p-2 text-[15px] font-extrabold text-plum-line">
                  {d.day}
                </div>
              );
            }
            const list = byDay.get(d.iso) ?? [];
            const past = d.iso < today;
            const isToday = d.iso === today;
            const isPicked = d.iso === picked;
            const shown = list.length > CALENDAR_CELL_MAX ? list.slice(0, CALENDAR_CELL_MAX - 1) : list;
            const h = dayHeading(d.iso);
            return (
              <div
                key={d.iso}
                className={`flex min-h-[124px] min-w-0 flex-col gap-1 rounded-[14px] border-2 p-2 ${
                  isPicked ? "border-spotlight-yellow bg-plum-deep" : isToday ? "border-laugh-pink bg-radar-plum" : "border-transparent bg-radar-plum"
                } ${past ? "opacity-40" : ""}`}
              >
                <div className="flex items-center justify-between">
                  {past ? (
                    <span className="text-[15px] font-extrabold">{d.day}</span>
                  ) : (
                    <Link
                      href={href(c, { day: d.iso })}
                      scroll={false}
                      aria-label={`${h.weekday} ${h.date}, ${list.length} ${list.length === 1 ? "show" : "shows"}`}
                      aria-current={isPicked ? "date" : undefined}
                      className="-m-1 rounded-md p-1 text-[15px] font-extrabold hover:text-spotlight-yellow"
                    >
                      {d.day}
                    </Link>
                  )}
                  {isToday && <span className="rounded-full bg-laugh-pink px-2 py-0.5 text-[10px] font-extrabold tracking-[0.5px]">TONIGHT</span>}
                </div>
                {!past &&
                  shown.map((s) => (
                    <Link
                      key={s.id}
                      href={showHref(s)}
                      title={s.title}
                      className="flex min-w-0 gap-1.5 rounded-[7px] bg-radar-purple px-1.5 py-1 text-[12.5px] leading-tight whitespace-nowrap hover:bg-black/30"
                    >
                      <span className="shrink-0 font-extrabold text-spotlight-yellow">{shortTime(new Date(s.starts_at))}</span>
                      {/* dir="auto": an Arabic title is cut at its end (left), not its start */}
                      <span dir="auto" className="truncate text-left font-bold">
                        <Title show={s} />
                      </span>
                    </Link>
                  ))}
                {!past && list.length > shown.length && (
                  <Link href={href(c, { day: d.iso })} scroll={false} className="pl-1 text-[12.5px] font-extrabold text-spotlight-yellow underline hover:text-white">
                    +{list.length - shown.length} more
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        {/* Phone month grid: one dot per show (up to 3), tap a day to list its shows */}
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
            const isPicked = d.inMonth && d.iso === picked;
            const dots = (
              <span aria-hidden="true" className="flex h-1.5 gap-[3px]">
                {list.slice(0, 3).map((s) => (
                  <i key={s.id} className={`h-1.5 w-1.5 rounded-full ${isPicked ? "bg-radar-purple" : isToday ? "bg-laugh-pink" : "bg-spotlight-yellow"}`} />
                ))}
              </span>
            );
            const box = `flex h-12 flex-col items-center gap-1 rounded-xl pt-1.5 text-[15px] font-extrabold ${
              isPicked ? "bg-spotlight-yellow text-radar-purple" : isToday ? "ring-2 ring-laugh-pink ring-inset" : ""
            }`;
            if (!d.inMonth || past) {
              return (
                <span key={d.iso} aria-hidden="true" className={`${box} ${d.inMonth ? "opacity-35" : "text-plum-line"}`}>
                  {d.day}
                </span>
              );
            }
            const h = dayHeading(d.iso);
            return (
              <Link
                key={d.iso}
                href={href(c, { day: d.iso })}
                scroll={false}
                aria-label={`${h.weekday} ${h.date}, ${list.length} ${list.length === 1 ? "show" : "shows"}`}
                aria-current={isPicked ? "date" : undefined}
                className={box}
              >
                {d.day}
                {dots}
              </Link>
            );
          })}
        </div>
      </section>

      {/* The picked day's shows */}
      <section aria-labelledby="day-shows" className={`${container} flex flex-col gap-3 pt-4 pb-10 md:gap-4`}>
        {shows.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-card bg-radar-plum p-6 md:p-10">
            <p id="day-shows" className="font-display text-[22px] md:text-display-md">
              Nothing on the radar this month
            </p>
            {isFiltered(f) ? (
              <Link href={clearHref(c)} className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-3 font-extrabold text-radar-purple hover:bg-white">
                Clear all
              </Link>
            ) : (
              canNext && (
                <Link
                  href={href(c, { month: addMonths(f.month, 1) })}
                  className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-3 font-extrabold text-radar-purple hover:bg-white"
                >
                  See next month
                </Link>
              )
            )}
          </div>
        ) : (
          heading && (
            <>
              <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:gap-3.5">
                <h2 id="day-shows" className="font-display text-[24px] leading-none tracking-[1.5px] md:text-[32px]">
                  <span className="md:hidden">
                    {heading.short.split(" ")[0].toUpperCase()} <span className="text-spotlight-yellow">{heading.short.split(" ").slice(1).join(" ").toUpperCase()}</span>
                  </span>
                  <span className="hidden md:inline">
                    {heading.weekday.toUpperCase()} <span className="text-spotlight-yellow">{heading.date.toUpperCase()}</span>
                  </span>
                </h2>
                <p className="text-sm text-lavender-text md:text-base">
                  {pickedShows.length === 0 ? "No shows on this day. Pick another day." : `${pickedShows.length} ${pickedShows.length === 1 ? "show" : "shows"}`}
                </p>
              </div>
              {pickedShows.length > 0 && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-5">
                  {pickedShows.map((s) => (
                    <ShowCard key={s.id} show={s} now={now} badge={listBadge(s)} />
                  ))}
                </div>
              )}
            </>
          )
        )}
      </section>
    </>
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
