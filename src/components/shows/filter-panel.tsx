import Link from "next/link";
import { SearchIcon } from "../icons";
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
  type ShowsZone,
} from "@/lib/shows-filters";
import { FilterSheet, NavCheckbox, NavSelect, type NavOption } from "./nav-controls";
import { PerformerSearch } from "./performer-search";
import { FilterChip as Chip, FilterLink } from "./filter-nav";

/**
 * The one filter section of All shows, the same on the List and Calendar views
 * (Dina, 2026-12-12, option B "Side panel" on the design canvas): a side panel on
 * computers and a Filters sheet on phones, with the same sections in the same order.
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
  clearHref: string;
  /** The calendar can show past days, so Pick dates may start before today. */
  pastDates: boolean;
};

const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border-2 px-3.5 text-sm";
const chipOn = "border-spotlight-yellow bg-spotlight-yellow font-extrabold text-radar-purple";
const chipOff = "border-plum-line font-bold text-white hover:border-spotlight-yellow";
const label = "text-[13px] font-extrabold tracking-[1px] text-lavender-text";

const ZONE_CHIPS: { value: ShowsZone; label: string }[] = [
  { value: "all", label: "Anywhere" },
  { value: "local", label: "In Egypt" },
  { value: "outbound", label: "On tour" },
  { value: "inbound", label: "Visiting" },
];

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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-2.5">
      <span className={label}>{title.toUpperCase()}</span>
      {children}
    </div>
  );
}

function ChipLink({ on, href, group, children }: { on: boolean; href: string; group: string; children: React.ReactNode }) {
  return (
    <Chip href={href} on={on} group={group} className={chip} onClass={chipOn} offClass={chipOff}>
      {children}
    </Chip>
  );
}

/**
 * The When chips (Dina, 2026-12-12: This week in place of This weekend, no Next
 * month; Pick dates kept). Old ?when=next or ?when=weekend links still work and show as one extra chip.
 */
const WHEN_CHIPS = WHEN_OPTIONS.filter((w) => w.value !== "next" && w.value !== "weekend");

/** Language chips (Dina, 2026-12-12: no Mixed); an old ?lang=mixed link still shows its chip. */
const languageChips = (f: ShowsFilters) => LANGUAGE_OPTIONS.filter((l) => l.value !== "mixed" || f.lang === "mixed");

function PanelSearch({ c, id }: { c: FilterCtx; id: string }) {
  return (
    <form action={c.action} role="search" className="flex w-full gap-1.5 rounded-[14px] bg-white p-[5px]">
      <HiddenFields href={c.href({})} skip={["q", "page", "day", ...c.formSkip]} />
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
        className="min-w-0 flex-1 rounded-[10px] px-3 py-2.5 text-base font-bold text-radar-purple placeholder:font-normal placeholder:text-radar-purple/60"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-radar-purple text-spotlight-yellow hover:bg-radar-plum"
      >
        <SearchIcon />
      </button>
    </form>
  );
}

function PickDates({ c, idPrefix }: { c: FilterCtx; idPrefix: string }) {
  const active = c.f.when === "dates";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  return (
    <details className="group w-full" open={active || undefined}>
      <summary
        className={`${chip} cursor-pointer list-none [&::-webkit-details-marker]:hidden ${
          active ? chipOn : "border-dashed border-plum-line font-bold text-white hover:border-spotlight-yellow"
        }`}
      >
        {active ? datesLabel(c.f.from, c.f.to) : "Pick dates"}
      </summary>
      <form action={c.action} className="mt-2.5 flex flex-col gap-2.5 rounded-[14px] border-2 border-plum-line bg-radar-purple p-3">
        <HiddenFields href={c.href({ when: "dates" })} skip={["from", "to", "when", "page", "month", "day", ...c.formSkip]} />
        <input type="hidden" name="when" value="dates" />
        <div className="grid grid-cols-2 gap-2">
          {(["from", "to"] as const).map((k) => (
            <label key={k} htmlFor={`${idPrefix}-${k}`} className="flex flex-col gap-1 text-[13px] font-bold text-lavender-text">
              {k === "from" ? "From" : "To"}
              <input
                id={`${idPrefix}-${k}`}
                type="date"
                name={k}
                min={c.pastDates ? undefined : today}
                defaultValue={c.f[k] ?? ""}
                className="min-h-11 w-full min-w-0 rounded-[10px] bg-white px-2 text-[15px] font-bold text-radar-purple"
              />
            </label>
          ))}
        </div>
        <button type="submit" className="min-h-11 rounded-button bg-spotlight-yellow font-extrabold text-radar-purple hover:bg-white">
          Show these dates
        </button>
      </form>
    </details>
  );
}

/** Country and City share one row in the panel, so their menus are a little tighter. */
const compactSelect = "pl-2.5! pr-7! text-[13px]!";

/** The country shown in the Country menu: the picked one, or the picked city's country. */
function shownCountry(c: FilterCtx): string | null {
  return c.f.country ?? c.cities.find((x) => x.slug === c.f.city)?.country_code ?? null;
}

function CountryControl({ c, id }: { c: FilterCtx; id: string }) {
  if (c.lockedCity) return null;
  const options: NavOption[] = [
    { value: "", label: "All countries", href: c.href({ country: null, city: null }) },
    ...countriesOf(c.cities).map((x) => {
      const keepCity = c.cities.some((y) => y.slug === c.f.city && y.country_code === x.code);
      return { value: x.code, label: `${flagOf(x.code)} ${x.name}`, href: c.href({ country: x.code, city: keepCity ? c.f.city : null }) };
    }),
  ];
  return <NavSelect id={id} label="Country" value={shownCountry(c) ?? ""} options={options} selectClassName={compactSelect} />;
}

function CityControl({ c, id }: { c: FilterCtx; id: string }) {
  if (c.lockedCity) {
    const name = c.cities.find((x) => x.slug === c.f.city)?.name ?? c.f.city;
    return (
      <Link
        href={showsHref({ ...c.f, city: null, country: c.cities.find((x) => x.slug === c.f.city)?.country_code ?? DEFAULT_COUNTRY }, {}, "/shows")}
        className={`${chip} ${chipOn} self-start`}
      >
        City: {name} <span aria-hidden="true" className="ml-2">×</span>
        <span className="sr-only">(show all cities)</span>
      </Link>
    );
  }
  const country = shownCountry(c);
  const cities = country ? c.cities.filter((x) => x.country_code === country) : c.cities;
  const options: NavOption[] = [
    // Back to every city of the country shown (a city alone in the address implies its country).
    { value: "", label: "All cities", href: c.href({ city: null, country: country }) },
    ...cities.map((city) => ({
      value: city.slug,
      label: city.name,
      // Picking a city also picks its country.
      href: c.href({ city: city.slug, country: city.country_code }),
      group: country ? undefined : city.country_name,
    })),
  ];
  return <NavSelect id={id} label="City" value={c.f.city ?? ""} options={options} selectClassName={compactSelect} />;
}

function PerformerControl({ c, id }: { c: FilterCtx; id: string }) {
  const value = c.f.comedian ? `comedian:${c.f.comedian}` : c.f.group ? `group:${c.f.group}` : "";
  const options: NavOption[] = [
    { value: "", label: "Performer: All", href: c.href({ comedian: null, group: null }) },
    ...c.performers.map((p) => ({
      value: `${p.kind}:${p.slug}`,
      label: p.name,
      group: p.kind === "group" ? "Groups" : "Comedians",
      href: c.href(p.kind === "group" ? { group: p.slug, comedian: null } : { comedian: p.slug, group: null }),
    })),
  ];
  // Keep a performer from the address visible even if they have no upcoming shows.
  if (value && !options.some((o) => o.value === value)) {
    options.push({ value, label: (c.f.comedian ?? c.f.group)!, href: c.href({}) });
  }
  return <PerformerSearch id={id} value={value} options={options} className="w-full" />;
}

/**
 * "On tour" lists Egyptian comedians' shows abroad, so with the Egypt default it
 * looks at every country instead (otherwise it would always be empty).
 */
function zoneChange(c: FilterCtx, zone: ShowsZone): Partial<ShowsFilters> {
  if (zone === "outbound" && c.f.country === DEFAULT_COUNTRY) return { zone, country: null, city: null };
  return { zone };
}

/** Every filter section, in the same order on both views and both screen sizes. */
function Sections({ c, idPrefix }: { c: FilterCtx; idPrefix: string }) {
  return (
    <>
      {!c.f.past && (
        <Section title="When">
          <div className="flex flex-wrap gap-2">
            {WHEN_CHIPS.map((w) => (
              <ChipLink key={w.value} group="when" on={c.f.when === w.value} href={c.href({ when: w.value, from: null, to: null })}>
                {w.value === "all" ? "Any date" : w.label}
              </ChipLink>
            ))}
            {c.f.when !== "dates" && !WHEN_CHIPS.some((w) => w.value === c.f.when) && (
              <ChipLink group="when" on href={c.href({ when: c.f.when, from: c.f.from, to: c.f.to })}>
                {whenLabel(c.f)}
              </ChipLink>
            )}
            <PickDates c={c} idPrefix={`${idPrefix}-d`} />
          </div>
        </Section>
      )}
      <Section title="Where">
        {c.lockedCity ? (
          <CityControl c={c} id={`${idPrefix}-city`} />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <CountryControl c={c} id={`${idPrefix}-country`} />
            <CityControl c={c} id={`${idPrefix}-city`} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {ZONE_CHIPS.map((z) => (
            <ChipLink key={z.value} group="zone" on={c.f.zone === z.value} href={c.href(zoneChange(c, z.value))}>
              {z.label}
            </ChipLink>
          ))}
        </div>
      </Section>
      <Section title="Performer">
        <PerformerControl c={c} id={`${idPrefix}-performer`} />
        <div className="flex flex-wrap gap-2">
          {TYPE_CHIPS.map((t) => (
            <ChipLink key={t.value} group="type" on={c.f.type === t.value} href={c.href({ type: t.value })}>
              {t.label}
            </ChipLink>
          ))}
        </div>
      </Section>
      <Section title="Language">
        <div className="flex flex-wrap gap-2">
          <ChipLink group="lang" on={!c.f.lang} href={c.href({ lang: null })}>
            Any
          </ChipLink>
          {languageChips(c.f).map((l) => (
            <ChipLink key={l.value} group="lang" on={c.f.lang === l.value} href={c.href({ lang: l.value })}>
              {l.label}
            </ChipLink>
          ))}
        </div>
      </Section>
      {!c.f.past && (
        <NavCheckbox id={`${idPrefix}-soldout`} label="Hide sold out" checked={c.f.hideSoldOut} href={c.href({ hideSoldOut: !c.f.hideSoldOut })} />
      )}
    </>
  );
}

/** Removable chips for the active filters, with names for the country, city and performer. */
export function filterChips(c: FilterCtx): FilterChip[] {
  const f = c.f;
  const names = {
    country: c.cities.find((x) => x.country_code === f.country)?.country_name ?? null,
    city: c.cities.find((x) => x.slug === f.city)?.name ?? null,
    performer: c.performers.find((p) => p.slug === (f.comedian ?? f.group))?.name ?? null,
  };
  const cityCountry = c.cities.find((x) => x.slug === f.city)?.country_code ?? null;
  return activeChips(f, names)
    .filter((x) => !(c.lockedCity && "city" in x.remove))
    .map((x) =>
      // Removing a city keeps its country (e.g. /shows?city=riyadh → Saudi Arabia).
      "city" in x.remove && !("country" in x.remove) && !f.country && cityCountry
        ? { ...x, remove: { ...x.remove, country: cityCountry } }
        : x,
    );
}

/** Computer side panel (wide screens). */
export function FilterPanel({ c }: { c: FilterCtx }) {
  const filtered = filterChips(c).length > 0;
  return (
    <aside aria-label="Filters" className="hidden w-[300px] shrink-0 self-start rounded-[20px] bg-radar-plum p-5 lg:block">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[24px] leading-none tracking-[1px]">FILTERS</h2>
          {filtered && (
            <FilterLink href={c.clearHref} className="text-[15px] font-extrabold text-spotlight-yellow underline hover:text-white">
              Clear all
            </FilterLink>
          )}
        </div>
        <PanelSearch c={c} id="d-q" />
        <Sections c={c} idPrefix="d" />
      </div>
    </aside>
  );
}

/**
 * Phone and tablet filters: search, the Filters button (same sections in a sheet),
 * an optional control beside it (Sort on the List view) and the active filters as chips.
 */
export function PhoneFilters({ c, resultLabel, beside }: { c: FilterCtx; resultLabel: string; beside?: React.ReactNode }) {
  const chips = filterChips(c);
  return (
    <section aria-label="Filters" className="flex flex-col gap-2.5 pb-4 lg:hidden">
      <PanelSearch c={c} id="m-q" />
      <div className="flex gap-2">
        <FilterSheet count={chips.filter((x) => !("q" in x.remove)).length} resultLabel={resultLabel}>
          <Sections c={c} idPrefix="m" />
          {chips.length > 0 && (
            <FilterLink href={c.clearHref} className="self-start py-2 text-[15px] font-extrabold text-spotlight-yellow underline">
              Clear all
            </FilterLink>
          )}
        </FilterSheet>
        {beside}
      </div>
      {chips.length > 0 && (
        <ul aria-label="Active filters" className="flex flex-wrap gap-1.5">
          {chips.map((x) => (
            <li key={x.label} className="flex items-center gap-1.5 rounded-full bg-radar-plum py-1.5 pr-1.5 pl-3 text-[13px] font-bold">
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
