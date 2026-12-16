import Link from "next/link";
import { getCities, getComingUp, getHomeSettings } from "@/lib/data/home";
import { ShowCard } from "../show-card";
import { FilterChips, FilterChipsSkeleton } from "./filter-chips";
import { HomeSearch } from "./hero";
import { homeFilters } from "./params";
import { PhoneShowCard } from "./phone-show-card";
import { VIEW_SCRIPT, ViewSwitch } from "./view-switch";
import { pageNow } from "@/lib/page-clock";

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * Title row: "Coming up" with the List / Grid switch on phones and "See all shows" on
 * computers (Dina, 2026-12-09: no See all beside the switch; the button under the list stays).
 */
function SectionHeader({ past = false, allHref = "/shows" }: { past?: boolean; allHref?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 id="coming-up-title" className="pt-1 font-display text-[28px] leading-none md:pt-1.5 md:text-[40px]">
        {past ? (
          <>
            Past <span className="text-spotlight-yellow">shows</span>
          </>
        ) : (
          "Coming up"
        )}
      </h2>
      <ViewSwitch />
      <Link href={allHref} className="hidden font-extrabold text-spotlight-yellow hover:text-white md:inline">
        {past ? "See all past shows" : "See all shows"}
      </Link>
    </div>
  );
}

/**
 * The section reads data-view ("list" or "grid") for the phone cards. The inline script
 * puts back a visitor's saved Grid choice before the page is painted.
 */
function Wrapper({ children, busy = false }: { children: React.ReactNode; busy?: boolean }) {
  return (
    <section
      id="coming-up"
      data-view="list"
      suppressHydrationWarning
      aria-labelledby="coming-up-title"
      aria-busy={busy || undefined}
      className="group/cu mx-auto flex max-w-[1280px] scroll-mt-4 flex-col gap-3.5 px-[18px] pb-8 md:gap-5 md:px-8 md:pb-16"
    >
      <script dangerouslySetInnerHTML={{ __html: VIEW_SCRIPT }} />
      {children}
    </section>
  );
}

/**
 * Coming up (spec 5.4): the next 8 published shows on the homepage, any date unless a chip narrows it.
 * Only shows in the country of the country menu, Egypt by default (Dina, 2026-12-09).
 * The Past shows pill lists the last shows there instead, newest first, as ENDED cards.
 * Order (Dina, 2026-12-09): title row, search bar, filter pills, then the shows.
 * Phones get their own cards (List or Grid); computers keep 4 ShowCards per row.
 */
export async function ComingUp({ searchParams }: { searchParams: SP }) {
  const [{ when, country }, settings, cities] = await Promise.all([homeFilters(searchParams), getHomeSettings(), getCities()]);
  const code = country ?? "EG";
  const shows = await getComingUp(when, null, settings.comingUpCount, code);
  const now = await pageNow();
  const past = when === "past";
  const allHref = past ? `/shows?in=${code.toLowerCase()}&past=1` : `/shows?in=${code.toLowerCase()}`;

  return (
    <Wrapper>
      <SectionHeader past={past} allHref={allHref} />
      <HomeSearch />
      <FilterChips searchParams={searchParams} cities={cities} />
      {shows.length === 0 ? (
        <div className="mt-1 flex flex-col items-start gap-4 rounded-card bg-radar-plum p-6 md:p-10">
          <p className="font-display text-[22px] md:text-display-md">
            {past ? "No past shows here yet" : "Nothing on the radar for this filter yet"}
          </p>
          <Link
            href={country ? `/?country=${country.toLowerCase()}#coming-up` : "/#coming-up"}
            scroll={false}
            className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 py-3 font-extrabold text-radar-purple hover:bg-white"
          >
            Show all upcoming
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-1 flex flex-col gap-3 group-data-[view=grid]/cu:grid group-data-[view=grid]/cu:grid-cols-2 md:hidden">
            {shows.map((s) => (
              <PhoneShowCard key={s.id} show={s} now={now} />
            ))}
          </div>
          <div className="hidden md:mt-1 md:grid md:grid-cols-4 md:gap-5">
            {shows.map((s) => (
              <ShowCard key={s.id} show={s} now={now} />
            ))}
          </div>
        </>
      )}
      <div className="mt-1">
        <Link
          href={allHref}
          className="flex min-h-12 items-center justify-center rounded-button border-2 border-spotlight-yellow px-6 text-[15px] font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple md:inline-flex md:text-base"
        >
          {past ? "See all past shows" : "See all upcoming shows"}
        </Link>
      </div>
    </Wrapper>
  );
}

export function ComingUpSkeleton() {
  return (
    <Wrapper busy>
      <SectionHeader />
      <HomeSearch />
      <FilterChipsSkeleton />
      <div className="mt-1 grid grid-cols-1 gap-3 group-data-[view=grid]/cu:grid-cols-2 md:grid-cols-4 md:gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-[108px] animate-pulse rounded-2xl bg-radar-plum group-data-[view=grid]/cu:h-[210px] md:h-[340px] md:rounded-card"
          />
        ))}
      </div>
    </Wrapper>
  );
}
