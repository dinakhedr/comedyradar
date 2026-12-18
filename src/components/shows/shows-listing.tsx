import Link from "next/link";
import { redirect } from "next/navigation";
import { Pagination } from "../pagination";
import { ShowCard } from "../show-card";
import { getCities } from "@/lib/data/home";
import { getPerformerOptions, getShowsPage } from "@/lib/data/shows";
import type { City, ShowRow } from "@/lib/data/types";
import { cardBadge, showHref, type BadgeInfo } from "@/lib/show-display";
import { itemListJsonLd, jsonLdHtml } from "@/lib/seo";
import {
  parseShowsFilters,
  SHOWS_PER_PAGE,
  showingLine,
  showsHref,
  SORT_OPTIONS,
  whenLabel,
  type ShowsFilters,
} from "@/lib/shows-filters";
import { NavSelect } from "./nav-controls";
import { FilterLink, FilterNav, FilterResults } from "./filter-nav";
import { FilterPanel, PhoneFilters, type FilterCtx } from "./filter-panel";
import { ViewSwitch } from "./view-switch";
import { calendarHrefFromList } from "@/lib/shows-calendar";
import { pageNow } from "@/lib/page-clock";

type SP = Promise<Record<string, string | string[] | undefined>>;

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";

/** The badge on an All shows card: the Coming up badge, or ON TOUR for shows abroad. */
export function listBadge(show: ShowRow): BadgeInfo | null {
  return (
    cardBadge(show) ??
    (show.zone === "outbound"
      ? { label: "On tour", tone: "purple", icon: "tour" }
      : null)
  );
}

type Ctx = { f: ShowsFilters; base: string };

const href = (c: Ctx, change: Partial<ShowsFilters> = {}) =>
  showsHref(c.f, change, c.base);

/** Clear all: no filters, and All countries rather than the Egypt default (Dina, 2026-12-18). */
function clearAllHref(c: Ctx, lockedCity: boolean) {
  if (lockedCity) return c.f.past ? `${c.base}?past=1` : c.base;
  return c.f.past ? "/shows?in=all&past=1" : "/shows?in=all";
}

/**
 * Upcoming | Past shows switch above the results (Dina, 2026-12-09). Past shows
 * keep the place and performer filters; the date filter and sort do not apply.
 */
function PastSwitch({ c }: { c: Ctx }) {
  const item =
    "flex min-h-11 flex-1 items-center justify-center rounded-full px-5 text-[15px] font-extrabold md:flex-none";
  const on = "bg-spotlight-yellow text-radar-purple";
  const off = "text-white hover:text-spotlight-yellow";
  return (
    <nav
      aria-label="Upcoming or past shows"
      className="flex gap-1 rounded-full bg-radar-plum p-1"
    >
      <FilterLink
        href={href(c, { past: false })}
        aria-current={!c.f.past ? "page" : undefined}
        className={`${item} ${!c.f.past ? on : off}`}
      >
        Upcoming
      </FilterLink>
      <FilterLink
        href={href(c, {
          past: true,
          when: "all",
          from: null,
          to: null,
          sort: "date",
          hideSoldOut: false,
        })}
        aria-current={c.f.past ? "page" : undefined}
        className={`${item} ${c.f.past ? on : off}`}
      >
        Past shows
      </FilterLink>
    </nav>
  );
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Past shows grouped by Cairo month, newest first: [{ label: "December 2026", shows }]. */
function byMonth(
  shows: ShowRow[],
): { key: string; month: string; year: string; shows: ShowRow[] }[] {
  const out: { key: string; month: string; year: string; shows: ShowRow[] }[] =
    [];
  for (const s of shows) {
    const [y, m] = new Date(s.starts_at)
      .toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" })
      .split("-");
    const key = `${y}-${m}`;
    const last = out[out.length - 1];
    if (last && last.key === key) last.shows.push(s);
    else
      out.push({ key, month: MONTH_NAMES[Number(m) - 1], year: y, shows: [s] });
  }
  return out;
}

function SortSelect({
  c,
  id,
  mobile,
}: {
  c: Ctx;
  id: string;
  mobile?: boolean;
}) {
  return (
    <NavSelect
      id={id}
      label={mobile ? "Sort" : "Sort by"}
      srOnlyLabel={mobile}
      value={c.f.sort}
      options={SORT_OPTIONS.map((s) => ({
        value: s.value,
        label: mobile ? `Sort: ${s.short}` : s.label,
        href: href(c, { sort: s.value }),
      }))}
      className={mobile ? "flex-1" : ""}
      selectClassName={
        mobile ? "bg-radar-plum text-sm text-center" : "bg-radar-plum"
      }
    />
  );
}

/**
 * All shows (docs/website-spec.md, 7.1), also used by /shows/city/[city] with the city preset.
 * Filters sit in the shared side panel, the same as the Calendar view (Dina, 2026-12-12).
 */
export async function ShowsListing({
  searchParams,
  city,
}: {
  searchParams: SP;
  city?: City;
}) {
  const f = parseShowsFilters(
    await searchParams,
    city ? { city: city.slug } : {},
  );
  const base = city ? `/shows/city/${city.slug}` : "/shows";
  const [{ shows, total }, cities, performers] = await Promise.all([
    getShowsPage(f),
    getCities(),
    getPerformerOptions(),
  ]);
  const c: Ctx = { f, base };
  const lockedCity = !!city;
  // A city picked on All shows opens that city's own page, the address search engines
  // index (Dina, 2026-12-18). The other filters come along.
  const cityPage = (slug: string) =>
    showsHref({ ...f, city: slug, country: null }, {}, `/shows/city/${slug}`);
  if (!city && f.city && cities.filter((x) => x.slug === f.city).length === 1)
    redirect(cityPage(f.city));
  const fc: FilterCtx = {
    f,
    href: (change) => href(c, change),
    action: base,
    formSkip: [],
    cities,
    performers,
    lockedCity,
    cityHref: lockedCity ? undefined : cityPage,
    clearHref: clearAllHref(c, lockedCity),
    pastDates: false,
  };
  const now = await pageNow();
  const pages = Math.max(1, Math.ceil(total / SHOWS_PER_PAGE));
  const page = Math.min(f.page, pages);

  return (
    <>
      <section className={`${container} pb-[18px] md:pb-6`}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[56px] md:tracking-[2px]">
            {city ? (
              <>
                STAND-UP COMEDY IN{" "}
                <span className="text-spotlight-yellow">
                  {city.name.toUpperCase()}
                </span>
              </>
            ) : (
              <>
                ALL <span className="text-spotlight-yellow">SHOWS</span>
              </>
            )}
          </h1>
          <ViewSwitch
            view="list"
            listHref={href(c)}
            calendarHref={calendarHrefFromList(f)}
            className="w-full md:w-auto"
          />
        </div>
        {city && (
          // A short line for people and search engines on what the city page holds (SEO task, 2026-12-18).
          <p className="mt-3 max-w-[720px] text-small leading-relaxed text-lavender-text md:mt-4 md:text-[15px]">
            Every upcoming stand-up comedy show in {city.name}, in one place:
            dates, venues, comedians and ticket links. Pick a date or a comedian
            below, or switch to the calendar to plan your month.
          </p>
        )}
      </section>
      {shows.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdHtml(
              itemListJsonLd(
                city ? `Stand-up comedy shows in ${city.name}` : "Comedy shows",
                shows.map((s) => ({ name: s.title, path: showHref(s) })),
              ),
            ),
          }}
        />
      )}

      <FilterNav>
        <div
          className={`${container} flex flex-col pb-10 lg:flex-row lg:items-start lg:gap-6`}
        >
          <FilterPanel c={fc} />
          <section
            aria-label="Shows"
            className="flex min-w-0 flex-1 flex-col gap-3 md:gap-5"
          >
            <PhoneFilters
              c={fc}
              resultLabel={`Show ${total} ${f.past ? "past " : ""}${total === 1 ? "show" : "shows"}`}
              beside={!f.past && <SortSelect c={c} id="m-sort" mobile />}
            />
            <FilterResults className="flex flex-col gap-3 md:gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex w-full flex-col gap-2.5 md:w-auto md:flex-row md:items-center md:gap-4">
                  <PastSwitch c={c} />
                  <p
                    className="text-[13px] text-lavender-text md:text-[15px]"
                    aria-live="polite"
                  >
                    {f.past
                      ? showingLine(page, total).replace(
                          /shows?$/,
                          (w) => `past ${w}`,
                        )
                      : showingLine(page, total)}
                    <span className="hidden md:inline">
                      {" "}
                      · {f.past ? "newest first" : whenLabel(f)}
                    </span>
                  </p>
                </div>
                {!f.past && (
                  <div className="hidden lg:block">
                    <SortSelect c={c} id="d-sort" />
                  </div>
                )}
              </div>
              {shows.length === 0 ? (
                <div className="flex flex-col items-start gap-4 rounded-card bg-radar-plum p-6 md:p-10">
                  <p className="font-display text-[22px] md:text-display-md">
                    {f.past
                      ? "No past shows for these filters"
                      : "Nothing on the radar for these filters"}
                  </p>
                  <Link
                    href={fc.clearHref}
                    className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-3 font-extrabold text-radar-purple hover:bg-white"
                  >
                    Clear all
                  </Link>
                </div>
              ) : f.past ? (
                byMonth(shows).map((g) => (
                  <div key={g.key} className="flex flex-col gap-3 md:gap-4">
                    <h2 className="pt-2 font-display text-[22px] leading-none tracking-[1px] md:text-[26px]">
                      {g.month.toUpperCase()}{" "}
                      <span className="text-spotlight-yellow">{g.year}</span>
                    </h2>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
                      {g.shows.map((s) => (
                        <ShowCard key={s.id} show={s} now={now} />
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
                  {shows.map((s) => (
                    <ShowCard
                      key={s.id}
                      show={s}
                      now={now}
                      badge={listBadge(s)}
                    />
                  ))}
                </div>
              )}
              <Pagination
                page={page}
                pages={pages}
                href={(n) => href(c, { page: n })}
              />
            </FilterResults>
          </section>
        </div>
      </FilterNav>
    </>
  );
}

export function ShowsListingSkeleton() {
  return (
    <div
      className={`${container} flex flex-col gap-4 pb-10`}
      aria-busy="true"
      aria-label="Loading shows"
    >
      <div className="h-12 w-64 rounded-lg bg-radar-plum md:h-14" />
      <div className="flex gap-7">
        <div className="hidden h-[640px] w-[300px] shrink-0 rounded-[20px] bg-radar-plum lg:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="h-14 rounded-2xl bg-white/90 lg:hidden" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl bg-radar-plum md:h-[340px] md:rounded-card"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The city of a /shows/city/[city] address, or null when there is no such city. */
export async function findCity(slug: string): Promise<City | null> {
  const cities = await getCities();
  return cities.find((c) => c.slug === slug) ?? null;
}
