import Link from "next/link";
import type { City } from "@/lib/data/types";
import { countriesOf } from "@/lib/countries";
import type { HomeWhen } from "@/lib/home-filters";
import { CountrySelect } from "../country-select";
import { ClockIcon } from "../icons";
import { homeFilters } from "./params";

// "All shows" (Dina, 2026-12-09) is picked by default: the next shows, any date.
const WHEN_LABELS: { value: HomeWhen; label: string }[] = [
  { value: "past", label: "Past shows" },
  { value: "all", label: "All shows" },
  { value: "tonight", label: "Tonight" },
  { value: "weekend", label: "This weekend" },
  { value: "month", label: "This month" },
];

function href(when: HomeWhen, country: string | null) {
  const p = new URLSearchParams();
  if (when !== "all") p.set("when", when);
  if (country) p.set("country", country.toLowerCase());
  const qs = p.toString();
  return qs ? `/?${qs}#coming-up` : "/#coming-up";
}

// Smaller pills on phones (Dina, 2026-12-09), the usual size from md up.
const chip =
  "inline-flex min-h-9 shrink-0 items-center rounded-full border-[1.5px] px-3 text-[13px] md:min-h-11 md:border-2 md:px-5 md:text-[15px]";
const on = "border-spotlight-yellow bg-spotlight-yellow font-extrabold text-radar-purple";
const off = "border-plum-line font-bold text-white hover:border-spotlight-yellow";

/**
 * Filter chips: Past shows · Tonight · This weekend · This month, plus the country
 * dropdown (Dina, 2026-12-09: "Within range" removed). Coming up always lists only
 * the shows in the chosen country (Egypt by default). The country is the same one as
 * in the header menu, so the two always match. The choice lives in the address,
 * e.g. /?when=weekend&country=ae. "All shows" is picked by default (yellow): Coming up
 * shows the next shows, any date. Tapping another picked chip again goes back to All shows.
 */
export async function FilterChips({
  searchParams,
  cities,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  cities: City[];
}) {
  const { when, country } = await homeFilters(searchParams);

  return (
    <div role="group" aria-label="Filter shows" className="no-scrollbar -mx-[18px] flex items-center gap-1.5 overflow-x-auto px-[18px] pb-1 md:mx-0 md:flex-wrap md:gap-2.5 md:overflow-visible md:px-0">
      {WHEN_LABELS.map((w) => (
        <Link
          key={w.value}
          href={href(when === w.value ? "all" : w.value, country)}
          scroll={false}
          aria-current={when === w.value ? "true" : undefined}
          className={`${chip} ${when === w.value ? on : off} ${w.value === "past" ? "gap-1.5" : ""}`}
        >
          {w.value === "past" && <ClockIcon size={15} />}
          {w.label}
        </Link>
      ))}
      <span className="hidden h-7 w-0.5 bg-plum-line md:block" aria-hidden />
      <CountrySelect countries={countriesOf(cities)} id="hero-country" variant="chip" />
    </div>
  );
}

export function FilterChipsSkeleton() {
  return (
    <div className="flex gap-1.5 overflow-hidden md:gap-2.5" aria-hidden>
      {WHEN_LABELS.map((x) => (
        <span key={x.value} className={`${chip} ${x.value === "all" ? on : off}`}>
          {x.label}
        </span>
      ))}
    </div>
  );
}
