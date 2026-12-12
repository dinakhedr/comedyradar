import Link from "next/link";
import type { CSSProperties } from "react";
import { getActiveTours, getHomeSettings } from "@/lib/data/home";
import { cairoParts } from "@/lib/dates";
import { cityGeo, radarPoint } from "@/lib/radar-geo";
import { hasArabic } from "@/lib/seo";
import { countryLabel } from "@/lib/show-display";

const SWEEP_S = 8;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TINTS = ["#FF4D8D", "#2EC4B6", "#FFD60A", "#B98CFF", "#FF8C42"];

function months(from: string, to: string): string {
  const a = cairoParts(new Date(from));
  const b = cairoParts(new Date(to));
  if (a.year === b.year && a.month === b.month) return MONTHS[a.month - 1];
  return `${MONTHS[a.month - 1]} to ${MONTHS[b.month - 1]}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

const delay = (bearing: number) => `${((bearing / 360) * SWEEP_S).toFixed(2)}s`;

/**
 * On tour, "Radar from Cairo" (Dina, 2026-12-12): Cairo in the middle, a dot for
 * every city on the tours below, and each row lights up when the sweep passes
 * its next stop. No owner labels and no "See all tours" button.
 */
export async function RadarOnTour() {
  const settings = await getHomeSettings();
  // Up to ten tours beside the radar (Dina, 2026-12-12; the first design had five).
  const tours = await getActiveTours(Math.min(settings.toursCount, 10));
  if (tours.length === 0) return null;

  const blips = new Map<string, { left: number; top: number; bearing: number }>();
  const labels = new Map<string, { left: number; top: number }>();
  for (const t of tours) {
    for (const name of t.cities ?? []) {
      const geo = cityGeo(name);
      if (!geo || geo.country === "EG" || blips.has(name)) continue;
      const pt = radarPoint(geo);
      blips.set(name, pt);
      if (!labels.has(geo.country)) labels.set(geo.country, pt);
    }
  }

  return (
    <section className="rh-sec" aria-labelledby="rh-ot-title">
      <div className="rh-wrap">
        <div className="rh-head">
          <div>
            <h2 id="rh-ot-title" className="rh-h2 rh-disp">
              On <span style={{ color: "#ffd60a" }}>tour</span>
            </h2>
            <p className="rh-ot-lede">Comedians and comedy groups on tour. Open a tour to see every date.</p>
          </div>
          <Link className="rh-see" href="/tours">
            All tours
          </Link>
        </div>
        <div className="rh-ot" style={{ ["--sweep" as string]: `${SWEEP_S}s` } as CSSProperties}>
          <div className="rh-otradar" aria-hidden="true">
            <div className="rh-otsweep" />
            {[...blips.entries()].map(([name, p]) => (
              <span key={name} className="rh-otblip" style={{ left: `${p.left}%`, top: `${p.top}%`, animationDelay: delay(p.bearing) }} />
            ))}
            {[...labels.entries()].map(([code, p]) => (
              <span key={code} className="rh-otclab" style={{ left: `${p.left}%`, top: `${p.top}%` }}>
                {countryLabel(code)}
              </span>
            ))}
            <span className="rh-othome" />
            <span className="rh-othlab">Cairo</span>
          </div>
          <div className="rh-otrows">
            {tours.map((t, i) => {
              const next = cityGeo(t.next_city_name);
              const bearing = next && next.country !== "EG" ? radarPoint(next).bearing : 0;
              const nx = cairoParts(new Date(t.next_show_at));
              const thumb = t.poster_url ?? t.owner_photo_url;
              const tint = TINTS[i % TINTS.length];
              return (
                <Link key={t.id} className="rh-ottrow" href={`/tours/${t.slug}`} style={{ animationDelay: delay(bearing) }}>
                  <span
                    className="rh-otthumb rh-disp"
                    style={thumb ? undefined : { color: tint, background: `radial-gradient(ellipse 70% 70% at 70% 20%, ${tint}66, transparent 65%), linear-gradient(160deg, #4A1470, #1C0636)` }}
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage
                      <img src={thumb} alt="" loading="lazy" />
                    ) : (
                      initials(t.owner_name)
                    )}
                  </span>
                  <span className="rh-otinfo">
                    <span className="rh-otown">{t.owner_name}</span>
                    <span className={`rh-ottn${hasArabic(t.name) ? " rh-ar" : ""}`} dir={hasArabic(t.name) ? "rtl" : undefined}>
                      {t.name}
                    </span>
                    <span className="rh-otmeta">
                      {t.show_count} {t.show_count === 1 ? "show" : "shows"} · {months(t.first_show_at, t.last_show_at)}
                    </span>
                  </span>
                  <span className="rh-otnx">
                    <small>
                      Next stop · {nx.day} {SHORT[nx.month - 1]}
                    </small>
                    {t.next_city_name && (
                      <b>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                          <circle cx="12" cy="9.5" r="2.5" />
                        </svg>
                        {t.next_city_name}
                      </b>
                    )}
                    <span className="rh-otvt">View tour</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
