import Link from "next/link";
import { CalendarIcon, CloseIcon, SearchIcon } from "../icons";
import type { PerformerOption } from "@/lib/data/shows";
import type { City } from "@/lib/data/types";
import { countriesOf, flagOf } from "@/lib/countries";
import {
  activeChips,
  datesLabel,
  DEFAULT_COUNTRY,
  LANGUAGE_OPTIONS,
  showsHref,
  WHEN_OPTIONS,
  whenLabel,
  type FilterChip,
  type ShowsFilters,
  type ShowsType,
} from "@/lib/shows-filters";
import {
  FilterSheet,
  NavCheckbox,
  NavSelect,
  type NavOption,
} from "./nav-controls";
import { FilterChip as Chip, FilterLink } from "./filter-nav";
import { DateRangePicker } from "./date-range-picker";

/**
 * The one filter section of All shows, the same on the List and Calendar views
 * (Dina, 2026-12-12, option B "Side panel" on the design canvas): a side panel on
 * computers and a Filters sheet on phones, with the same sections in the same order.
 * Slimmer since 2026-12-18 (Dina, option A "tidy side panel"): each choice group is one
 * thin segmented bar, Where is the Country and City menus only, Performer is a menu like
 * them, Hide sold out is a switch and Clear all sits at the bottom.
 */
export type FilterCtx = {
  f: ShowsFilters;
  /** The address of the current view with some filters changed. */
  href: (change: Partial<ShowsFilters>) => string;
  /** Where the search and date forms are sent (the current view's path). */
  action: string;
  /** Address fields the plain forms leave out (besides the ones they set). */
  formSkip: string[];
  cities: City[];
  performers: PerformerOption[];
  /** /shows/city/[city]: the city is part of the path. */
  lockedCity: boolean;
  /** List view: where picking a city goes (its own city page, SEO task 2026-12-18). */
  cityHref?: (slug: string) => string;
  clearHref: string;
  /** The calendar can show past days, so Pick dates may start before today. */
  pastDates: boolean;
};

const label = "text-[12px] font-extrabold tracking-[1px] text-lavender-text";

/** One thin segmented bar per choice group (Dina, 2026-12-18: the pills were too bold and crowded). */
const segTrack =
  "flex gap-0.5 rounded-[11px] border border-plum-line bg-plum-deep p-[3px]";
const segItem =
  "flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-[8px] px-1.5 text-center text-[13px] leading-tight";
const segOn = "bg-spotlight-yellow font-bold text-radar-purple";
const segOff = "font-semibold text-white hover:text-spotlight-yellow";

/** The menus in the panel: 1px outline, 36px tall, semi-bold. */
const thinSelect =
  "min-h-9! border! py-1.5! pl-3! pr-8! text-[13px]! font-semibold!";

const TYPE_CHIPS: { value: ShowsType; label: string }[] = [
  { value: "all", label: "All" },
  { value: "comedian", label: "Comedians" },
  { value: "group", label: "Groups" },
];

/** Hidden inputs that keep the other filters when a plain form (search, dates) is sent. */
function HiddenFields({ href, skip }: { href: string; skip: string[] }) {
  const params = new URLSearchParams(href.split("?")[1] ?? "");
  return [...params.entries()]
    .filter(([k]) => !skip.includes(k))
    .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-2">
      <span className={label}>{title.toUpperCase()}</span>
      {children}
    </div>
  );
}

type SegItem = {
  key: string;
  label: React.ReactNode;
  href: string;
  on: boolean;
};

function Segmented({
  group,
  name,
  items,
}: {
  group: string;
  name: string;
  items: SegItem[];
}) {
  return (
    <div role="group" aria-label={name} className={segTrack}>
      {items.map((it) => (
        <Chip
          key={it.key}
          href={it.href}
          on={it.on}
          group={group}
          className={segItem}
          onClass={segOn}
          offClass={segOff}
        >
          {it.label}
        </Chip>
      ))}
    </div>
  );
}

/**
 * The When choices: All, This week, This month (Dina, 2026-12-12: no This weekend or Next
 * month; 2026-12-18: no Tonight), plus Pick dates. Old ?when=tonight, weekend or next links
 * still work and show as one extra choice.
 */
const WHEN_CHIPS = WHEN_OPTIONS.filter(
  (w) => w.value === "all" || w.value === "week" || w.value === "month",
);

/** Language chips (Dina, 2026-12-12: no Mixed); an old ?lang=mixed link still shows its chip. */
const languageChips = (f: ShowsFilters) =>
  LANGUAGE_OPTIONS.filter((l) => l.value !== "mixed" || f.lang === "mixed");

function PanelSearch({ c, id }: { c: FilterCtx; id: string }) {
  return (
    <form
      action={c.action}
      role="search"
      className="flex w-full gap-1.5 rounded-[12px] bg-white p-[3px]"
    >
      <HiddenFields
        href={c.href({})}
        skip={["q", "page", "day", ...c.formSkip]}
      />
      <label htmlFor={id} className="sr-only">
        Search shows
      </label>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={c.f.q}
        placeholder="Search shows, comedians, venues"
        autoComplete="off"
        className="min-w-0 flex-1 rounded-[10px] px-3 py-1.5 text-base font-semibold text-radar-purple placeholder:font-normal placeholder:text-radar-purple/60 md:text-[14px]"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-radar-purple text-spotlight-yellow hover:bg-radar-plum"
      >
        <SearchIcon size={17} />
      </button>
    </form>
  );
}

/**
 * Pick dates: a slim date field that opens the small calendar. The calendar closes by
 * itself once the last day is tapped (Dina, 2026-12-18); the × clears the dates.
 */
function PickDates({ c, idPrefix }: { c: FilterCtx; idPrefix: string }) {
  const active = c.f.when === "dates";
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Cairo",
  });
  const field =
    "flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-[10px] px-3 text-[13px] [&::-webkit-details-marker]:hidden";
  return (
    <div className="relative w-full">
      <details className="group w-full">
        <summary
          className={`${field} ${
            active
              ? "border border-spotlight-yellow bg-spotlight-yellow pr-11 font-bold text-radar-purple"
              : "border border-dashed border-plum-line font-semibold text-white hover:border-spotlight-yellow"
          }`}
        >
          <CalendarIcon
            size={15}
            className={active ? "" : "text-spotlight-yellow"}
          />
          {active ? datesLabel(c.f.from, c.f.to) : "Pick dates"}
        </summary>
        <DateRangePicker
          baseHref={c.href({ when: "dates", from: null, to: null })}
          from={active ? c.f.from : null}
          to={active ? c.f.to : null}
          today={today}
          allowPast={c.pastDates}
          idPrefix={`${idPrefix}-dates`}
        />
      </details>
      {active && (
        <FilterLink
          href={c.href({ when: "all", from: null, to: null })}
          aria-label="Clear the dates"
          className="absolute top-0 right-0 flex h-9 w-9 items-center justify-center rounded-[10px] text-radar-purple hover:bg-white/40"
        >
          <CloseIcon size={14} />
        </FilterLink>
      )}
    </div>
  );
}

/** The country shown in the Country menu: the picked one, or the picked city's country. */
function shownCountry(c: FilterCtx): string | null {
  return (
    c.f.country ??
    c.cities.find((x) => x.slug === c.f.city)?.country_code ??
    null
  );
}

function CountryControl({ c, id }: { c: FilterCtx; id: string }) {
  if (c.lockedCity) return null;
  const options: NavOption[] = [
    {
      value: "",
      label: "All countries",
      href: c.href({ country: null, city: null }),
    },
    ...countriesOf(c.cities).map((x) => {
      const keepCity = c.cities.some(
        (y) => y.slug === c.f.city && y.country_code === x.code,
      );
      return {
        value: x.code,
        label: `${flagOf(x.code)} ${x.name}`,
        href: c.href({ country: x.code, city: keepCity ? c.f.city : null }),
      };
    }),
  ];
  return (
    <NavSelect
      id={id}
      label="Country"
      value={shownCountry(c) ?? ""}
      options={options}
      selectClassName={thinSelect}
    />
  );
}

function CityControl({ c, id }: { c: FilterCtx; id: string }) {
  if (c.lockedCity) {
    const name = c.cities.find((x) => x.slug === c.f.city)?.name ?? c.f.city;
    return (
      <Link
        href={showsHref(
          {
            ...c.f,
            city: null,
            country:
              c.cities.find((x) => x.slug === c.f.city)?.country_code ??
              DEFAULT_COUNTRY,
          },
          {},
          "/shows",
        )}
        className="inline-flex min-h-9 items-center self-start rounded-[10px] border border-spotlight-yellow bg-spotlight-yellow px-3 text-[13px] font-bold text-radar-purple"
      >
        City: {name}{" "}
        <span aria-hidden="true" className="ml-2">
          ×
        </span>
        <span className="sr-only">(show all cities)</span>
      </Link>
    );
  }
  const country = shownCountry(c);
  const cities = country
    ? c.cities.filter((x) => x.country_code === country)
    : c.cities;
  const options: NavOption[] = [
    // Back to every city of the country shown (a city alone in the address implies its country).
    {
      value: "",
      label: "All cities",
      href: c.href({ city: null, country: country }),
    },
    ...cities.map((city) => ({
      value: city.slug,
      label: city.name,
      // Picking a city also picks its country.
      href: c.cityHref
        ? c.cityHref(city.slug)
        : c.href({ city: city.slug, country: city.country_code }),
      group: country ? undefined : city.country_name,
    })),
  ];
  return (
    <NavSelect
      id={id}
      label="City"
      value={c.f.city ?? ""}
      options={options}
      selectClassName={thinSelect}
    />
  );
}

/**
 * Performer menu, the same kind as Country and City (Dina, 2026-12-18). The All /
 * Comedians / Groups bar above it decides what it lists: All lists every comedian and
 * group with upcoming shows, under two headings.
 */
function PerformerControl({ c, id }: { c: FilterCtx; id: string }) {
  const value = c.f.comedian
    ? `comedian:${c.f.comedian}`
    : c.f.group
      ? `group:${c.f.group}`
      : "";
  const shown = c.performers.filter(
    (p) => c.f.type === "all" || p.kind === c.f.type,
  );
  const allLabel =
    c.f.type === "comedian"
      ? "All comedians"
      : c.f.type === "group"
        ? "All groups"
        : "All comedians and groups";
  const options: NavOption[] = [
    {
      value: "",
      label: allLabel,
      href: c.href({ comedian: null, group: null }),
    },
    ...shown.map((p) => ({
      value: `${p.kind}:${p.slug}`,
      label: p.name,
      group:
        c.f.type === "all"
          ? p.kind === "group"
            ? "Groups"
            : "Comedians"
          : undefined,
      href: c.href(
        p.kind === "group"
          ? { group: p.slug, comedian: null }
          : { comedian: p.slug, group: null },
      ),
    })),
  ];
  // Keep a performer from the address visible even if they have no upcoming shows.
  if (value && !options.some((o) => o.value === value)) {
    options.push({
      value,
      label: (c.f.comedian ?? c.f.group)!,
      href: c.href({}),
    });
  }
  return (
    <NavSelect
      id={id}
      label="Performer"
      value={value}
      options={options}
      selectClassName={thinSelect}
    />
  );
}

/** Changing All / Comedians / Groups drops a picked performer of the other kind. */
function typeChange(c: FilterCtx, type: ShowsType): Partial<ShowsFilters> {
  if (type === "comedian" && c.f.group) return { type, group: null };
  if (type === "group" && c.f.comedian) return { type, comedian: null };
  return { type };
}

/** Every filter section, in the same order on both views and both screen sizes. */
function Sections({ c, idPrefix }: { c: FilterCtx; idPrefix: string }) {
  const whenItems: SegItem[] = WHEN_CHIPS.map((w) => ({
    key: w.value,
    label: w.label,
    on: c.f.when === w.value,
    href: c.href({ when: w.value, from: null, to: null }),
  }));
  if (c.f.when !== "dates" && !WHEN_CHIPS.some((w) => w.value === c.f.when)) {
    whenItems.push({
      key: c.f.when,
      label: whenLabel(c.f),
      on: true,
      href: c.href({ when: c.f.when, from: c.f.from, to: c.f.to }),
    });
  }
  return (
    <>
      {!c.f.past && (
        <Section title="When">
          <Segmented group="when" name="When" items={whenItems} />
          <PickDates c={c} idPrefix={`${idPrefix}-d`} />
        </Section>
      )}
      <Section title="Where">
        {c.lockedCity ? (
          <CityControl c={c} id={`${idPrefix}-city`} />
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <CountryControl c={c} id={`${idPrefix}-country`} />
            <CityControl c={c} id={`${idPrefix}-city`} />
          </div>
        )}
      </Section>
      <Section title="Performer">
        <Segmented
          group="type"
          name="Performer type"
          items={TYPE_CHIPS.map((t) => ({
            key: t.value,
            label: t.label,
            on: c.f.type === t.value,
            href: c.href(typeChange(c, t.value)),
          }))}
        />
        <PerformerControl c={c} id={`${idPrefix}-performer`} />
      </Section>
      <Section title="Language">
        <Segmented
          group="lang"
          name="Language"
          items={[
            {
              key: "all",
              label: "All",
              on: !c.f.lang,
              href: c.href({ lang: null }),
            },
            ...languageChips(c.f).map((l) => ({
              key: l.value,
              label: l.label,
              on: c.f.lang === l.value,
              href: c.href({ lang: l.value }),
            })),
          ]}
        />
      </Section>
      {!c.f.past && (
        <div className="border-t border-plum-line pt-2">
          <NavCheckbox
            id={`${idPrefix}-soldout`}
            label="Hide sold out"
            checked={c.f.hideSoldOut}
            href={c.href({ hideSoldOut: !c.f.hideSoldOut })}
            variant="switch"
          />
        </div>
      )}
    </>
  );
}

/** Removable chips for the active filters, with names for the country, city and performer. */
export function filterChips(c: FilterCtx): FilterChip[] {
  const f = c.f;
  const names = {
    country:
      c.cities.find((x) => x.country_code === f.country)?.country_name ?? null,
    city: c.cities.find((x) => x.slug === f.city)?.name ?? null,
    performer:
      c.performers.find((p) => p.slug === (f.comedian ?? f.group))?.name ??
      null,
  };
  const cityCountry =
    c.cities.find((x) => x.slug === f.city)?.country_code ?? null;
  return activeChips(f, names)
    .filter((x) => !(c.lockedCity && "city" in x.remove))
    .map((x) =>
      // Removing a city keeps its country (e.g. /shows?city=riyadh → Saudi Arabia).
      "city" in x.remove &&
      !("country" in x.remove) &&
      !f.country &&
      cityCountry
        ? { ...x, remove: { ...x.remove, country: cityCountry } }
        : x,
    );
}

/**
 * How many filters Clear all would undo. All countries is where Clear all lands
 * (Dina, 2026-12-18), so it does not count on its own.
 */
function clearCount(c: FilterCtx): number {
  return filterChips(c).filter(
    (x) => !(x.label === "All countries" && !c.f.country && !c.f.city),
  ).length;
}

/** Clear all, at the bottom of the panel and of the phone sheet (Dina, 2026-12-18). */
function ClearAll({ c }: { c: FilterCtx }) {
  const n = clearCount(c);
  if (n === 0) return null;
  return (
    <FilterLink
      href={c.clearHref}
      className="flex min-h-9 items-center justify-center rounded-[10px] border border-spotlight-yellow text-[13px] font-bold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple"
    >
      Clear all filters ({n})
    </FilterLink>
  );
}

/** Computer side panel (wide screens). */
export function FilterPanel({ c }: { c: FilterCtx }) {
  return (
    <aside
      aria-label="Filters"
      className="hidden w-[300px] shrink-0 self-start rounded-[20px] bg-radar-plum p-5 lg:block"
    >
      <div className="flex flex-col gap-[18px]">
        <h2 className="font-display text-[22px] leading-none tracking-[1px]">
          FILTERS
        </h2>
        <PanelSearch c={c} id="d-q" />
        <Sections c={c} idPrefix="d" />
        <ClearAll c={c} />
      </div>
    </aside>
  );
}

/**
 * Phone and tablet filters: search, the Filters button (same sections in a sheet),
 * an optional control beside it (Sort on the List view) and the active filters as chips.
 */
export function PhoneFilters({
  c,
  resultLabel,
  beside,
}: {
  c: FilterCtx;
  resultLabel: string;
  beside?: React.ReactNode;
}) {
  const chips = filterChips(c);
  return (
    <section
      aria-label="Filters"
      className="flex flex-col gap-2.5 pb-4 lg:hidden"
    >
      <PanelSearch c={c} id="m-q" />
      <div className="flex gap-2">
        <FilterSheet
          count={chips.filter((x) => !("q" in x.remove)).length}
          resultLabel={resultLabel}
        >
          <Sections c={c} idPrefix="m" />
          <ClearAll c={c} />
        </FilterSheet>
        {beside}
      </div>
      {chips.length > 0 && (
        <ul aria-label="Active filters" className="flex flex-wrap gap-1.5">
          {chips.map((x) => (
            <li
              key={x.label}
              className="flex items-center gap-1.5 rounded-full bg-radar-plum py-1.5 pr-1.5 pl-3 text-[13px] font-bold"
            >
              {x.label}
              <FilterLink
                href={c.href(x.remove)}
                aria-label={`Remove ${x.label} filter`}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-radar-purple text-sm"
              >
                ×
              </FilterLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
