import Link from "next/link";
import { getFooterCities } from "@/lib/data/footer-cities";

/** Most cities shown as pills; phones show the first three so the pills stay on one row. */
const MAX_CITIES = 6;

/**
 * Homepage intro text, option B "City band" (Dina, 2026-12-18): sits just below the
 * hero (below the fold), tells search engines and visitors what Comedy Radar covers,
 * and links the cities with the most upcoming shows to their city pages.
 */
export async function RadarCityBand() {
  const cities = (await getFooterCities())
    .filter((c) => c.shows > 0)
    .sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name))
    .slice(0, MAX_CITIES);
  return (
    <section className="rh-cb" aria-labelledby="rh-cb-title">
      <div className="rh-cb-in">
        <h2 id="rh-cb-title" className="rh-cb-h">
          Stand-up comedy in Egypt, the Middle East, Europe and the USA
        </h2>
        <div className="rh-cb-body">
          <p className="rh-cb-p">
            Dates, venues, comedians and ticket links for every show in Cairo, Giza, Alexandria, Dubai, Riyadh, Beirut
            and more. Follow your favorite comedians and never miss their next show.
          </p>
          <nav className="rh-cb-pills" aria-label="Shows by city">
            {cities.map((c) => (
              <Link key={`${c.country_code}-${c.slug}`} className="rh-cb-pill" href={`/shows/city/${c.slug}`}>
                {c.name}
              </Link>
            ))}
            <Link className="rh-cb-pill rh-cb-all" href="/shows">
              All cities
            </Link>
          </nav>
        </div>
      </div>
    </section>
  );
}
