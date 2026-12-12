import Link from "next/link";
import { getHomeSettings } from "@/lib/data/home";
import { getVenuesListing } from "@/lib/data/venues";
import { venuePlace } from "@/components/venue-logo";
import { VenueDial } from "./venue-dial";

/** Venues: the ones with the most upcoming shows, skipping those taken off the homepage. */
export async function RadarVenues() {
  const [all, settings] = await Promise.all([getVenuesListing(), getHomeSettings()]);
  const venues = all.filter((v) => v.on_homepage !== false).slice(0, settings.venuesCount);
  if (venues.length === 0) return null;
  return (
    <section className="rh-sec" aria-labelledby="rh-vn-title">
      <div className="rh-wrap">
        <div className="rh-head">
          <h2 id="rh-vn-title" className="rh-h2 rh-disp">
            Venues
          </h2>
          <Link className="rh-see" href="/venues">
            See All Venues
          </Link>
        </div>
        <VenueDial
          venues={venues.map((v) => ({
            id: v.id,
            name: v.name,
            href: `/venues/${v.slug}`,
            logo: v.logo_url,
            place: venuePlace(v.area, v.city.name),
            country: v.country_name,
            flag: `/flags/${v.country_code.toLowerCase()}.svg`,
            upcoming: v.upcoming,
          }))}
          seconds={settings.venueDialSeconds}
        />
      </div>
    </section>
  );
}
