import Link from "next/link";
import { FavouriteButton } from "../favourites/favourite-button";
import { KeepWithLastWord, VerifiedMark } from "../verified/verified-seal";
import { VenueLogo, venuePlace } from "../venue-logo";
import { flagOf } from "@/lib/countries";
import { getVenuesListing } from "@/lib/data/venues";
import { cityChips, countryOptions, filterVenues, pickVenues, venuesHref, type VenueListItem } from "@/lib/venues-list";
import { NavSelect } from "../shows/nav-controls";

type SP = Promise<Record<string, string | string[] | undefined>>;

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border-2 px-4 text-sm md:px-[18px] md:text-[15px]";
const chipOn = "border-spotlight-yellow bg-spotlight-yellow font-extrabold text-radar-purple";
const chipOff = "border-plum-line font-bold text-white hover:border-spotlight-yellow";

function VenueCard({ v }: { v: VenueListItem }) {
  return (
    <article className="relative flex flex-col gap-2.5 rounded-[18px] bg-radar-plum p-3.5 md:rounded-card md:p-4">
      <VenueLogo src={v.logo_url} name={v.name} pinSize={48} className="w-full rounded-[14px]!" />
      <h2 className="text-[17px] leading-snug font-extrabold md:text-[19px]">
        <Link href={`/venues/${v.slug}`} className="after:absolute after:inset-0 hover:text-spotlight-yellow">
          <KeepWithLastWord text={v.name}>
            <VerifiedMark kind="venue" slug={v.slug} size={17} className="ml-1.5" />
          </KeepWithLastWord>
        </Link>
      </h2>
      <p className="text-[13px] text-lavender-text md:text-sm">
        {venuePlace(v.area, v.city.name)}
        <br />
        {v.country_name}{" "}
        <span aria-hidden="true">{flagOf(v.country_code)}</span>
      </p>
      {/* Heart at the far right of the shows line, like the comedian cards (Dina, 2026-12-21). */}
      <div className="mt-auto flex items-center justify-between gap-2">
        <p className={`text-[13px] md:text-sm ${v.upcoming ? "font-extrabold text-spotlight-yellow" : "text-lavender-text"}`}>
          {v.upcoming === 0 ? "No shows right now" : v.upcoming === 1 ? "1 show coming up" : `${v.upcoming} shows coming up`}
        </p>
        <FavouriteButton kind="venue" id={v.id} name={v.name} shape="card" />
      </div>
    </article>
  );
}

/** Title, country menu, city chips and the venue cards. */
export async function VenuesListing({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const all = await getVenuesListing();
  const pick = pickVenues(all, sp);
  const countries = countryOptions(all);
  const inCountry = pick.country ? all.filter((v) => v.country_code === pick.country) : [];
  const chips = cityChips(inCountry);
  const list = filterVenues(all, pick);
  return (
    <section aria-labelledby="venues-title" className={`${container} flex flex-col gap-4 pb-10 md:gap-5 md:pb-14`}>
      <div className="flex flex-col gap-2">
        <h1 id="venues-title" className="font-display text-[44px] leading-none md:text-[64px]">
          Venues
        </h1>
        <p className="text-base text-lavender-text md:text-lg">Where stand-up happens. Pick a venue to see its shows.</p>
      </div>
      {countries.length > 1 && (
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
          <NavSelect
            id="venues-country"
            label="Country"
            value={pick.country}
            options={[
              { value: "", label: `🌍 All countries (${all.length})`, href: venuesHref({}) },
              ...countries.map((c) => ({ value: c.code, label: `${flagOf(c.code)} ${c.name} (${c.count})`, href: venuesHref({ country: c.code }) })),
            ]}
            className="md:w-[260px]"
            selectClassName="bg-radar-plum"
          />
          {chips.length > 0 && (
            <nav aria-label="Cities" className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] md:mx-0 md:flex-wrap md:px-0">
              <Link
                href={venuesHref({ country: pick.country })}
                scroll={false}
                aria-current={pick.city ? undefined : "page"}
                className={`${chip} ${pick.city ? chipOff : chipOn}`}
              >
                All cities ({inCountry.length})
              </Link>
              {chips.map((c) => (
                <Link
                  key={c.slug}
                  href={venuesHref({ country: pick.country, city: c.slug })}
                  scroll={false}
                  aria-current={pick.city === c.slug ? "page" : undefined}
                  className={`${chip} ${pick.city === c.slug ? chipOn : chipOff}`}
                >
                  {c.name} ({c.count})
                </Link>
              ))}
            </nav>
          )}
        </div>
      )}
      {list.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {list.map((v) => (
            <VenueCard key={v.id} v={v} />
          ))}
        </div>
      ) : (
        <p className="rounded-card bg-radar-plum p-5 text-base text-lavender-text md:p-6 md:text-lg">
          <span className="font-extrabold text-white">No venues on the radar yet.</span> They will appear here as soon as they are added.
        </p>
      )}
    </section>
  );
}

export function VenuesListingSkeleton() {
  return (
    <div className={`${container} grid grid-cols-2 gap-3 pb-14 md:grid-cols-4 md:gap-5`} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="aspect-[3/4] rounded-card bg-radar-plum" />
      ))}
    </div>
  );
}
