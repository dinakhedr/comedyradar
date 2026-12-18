import Link from "next/link";

/** The city pills Dina picked (2026-12-18): always these three, then All cities. */
const CITIES = [
  { name: "Cairo", slug: "cairo" },
  { name: "Giza", slug: "giza" },
  { name: "Alexandria", slug: "alexandria" },
];

/**
 * Homepage intro text, option B "City band" (Dina, 2026-12-18): sits just below the
 * hero (below the fold), tells search engines and visitors what Comedy Radar covers,
 * and links Cairo, Giza and Alexandria to their city pages.
 */
export function RadarCityBand() {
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
            {CITIES.map((c) => (
              <Link key={c.slug} className="rh-cb-pill" href={`/shows/city/${c.slug}`}>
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
