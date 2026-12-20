import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { getActiveTours, getHomeSettings, getUpcomingCountsByCountry } from "@/lib/data/home";
import { cairoParts } from "@/lib/dates";
import { cityGeo, countryGeo, radarPoint } from "@/lib/radar-geo";
import { hasArabic } from "@/lib/seo";
import { countryLabel } from "@/lib/show-display";
import { resized } from "@/lib/image-url";
import { RADAR_SIZES, layoutRadar, type RadarCountry } from "@/lib/radar-layout";

const SWEEP_S = 8;
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TINTS = ["#FF4D8D", "#2EC4B6", "#FFD60A", "#B98CFF", "#FF8C42"];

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
 * Refined 2026-12-12 (Dina's pick B): two-column tiles with the poster, who, the
 * tour name and one chip with the next date and city. The whole tile opens the
 * tour; no show count and no "View tour" button.
 * Tiles show the tour's vertical poster when it has one (Dina, 2026-12-20: same tiles,
 * only the poster changes); otherwise the horizontal poster as before.
 * Radar refined 2026-12-18 (Dina's pick A, to stop dots and names overlapping): one dot
 * per country with its upcoming show count, Egypt and its count in the middle, dots
 * eased in from the rim and apart, each name straight beside its dot at one even gap.
 */
export async function RadarOnTour() {
  const settings = await getHomeSettings();
  // Up to ten tours beside the radar (Dina, 2026-12-12; the first design had five).
  const tours = await getActiveTours(Math.min(settings.toursCount, 10));
  if (tours.length === 0) return null;

  // One dot per country (Dina's pick A, 2026-12-18) with the number of upcoming shows
  // in that country inside it. Every country with at least one upcoming show is on the
  // radar, whether or not its show belongs to a tour listed beside it (Dina, 2026-12-18:
  // Italy had a show and no dot). A country with no upcoming show is left off (Kuwait).
  // The dot sits at the middle of the country's show cities; a city missing from the
  // radar's list falls back to the country's main city.
  const { counts, cities } = await getUpcomingCountsByCountry();
  const countries: RadarCountry[] = [];
  for (const [code, n] of Object.entries(counts)) {
    if (code === "EG" || n <= 0) continue;
    const geos = (cities[code] ?? []).map((c) => cityGeo(c)).filter((g) => g && g.country === code);
    if (geos.length === 0) {
      const fallback = countryGeo(code);
      if (!fallback) {
        console.error("RadarOnTour: no place on the radar for country", code);
        continue;
      }
      geos.push(fallback);
    }
    const pts = geos.map((g) => radarPoint(g!));
    countries.push({
      code,
      // "KSA" on the radar only (Dina, 2026-12-18).
      label: code === "SA" ? "KSA" : countryLabel(code),
      n,
      x: (pts.reduce((a, p) => a + p.left, 0) / pts.length) * 5.6,
      y: (pts.reduce((a, p) => a + p.top, 0) / pts.length) * 5.6,
    });
  }
  const placed = {
    d: layoutRadar(countries, RADAR_SIZES.desktop),
    m: layoutRadar(countries, RADAR_SIZES.mid),
    p: layoutRadar(countries, RADAR_SIZES.phone),
  };
  const at = (list: typeof placed.d, code: string) => list.find((c) => c.code === code)!;
  const shift = { start: "0%", end: "-100%", middle: "-50%" } as const;
  const egypt = counts.EG ?? 0;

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
            {countries.map((cn) => {
              const [d, m, p] = [at(placed.d, cn.code), at(placed.m, cn.code), at(placed.p, cn.code)];
              const dot = { "--xd": `${d.dx}%`, "--yd": `${d.dy}%`, "--xm": `${m.dx}%`, "--ym": `${m.dy}%`, "--xp": `${p.dx}%`, "--yp": `${p.dy}%`, animationDelay: delay(d.bearing) } as CSSProperties;
              const lab = {
                "--xd": `${d.lx}%`, "--yd": `${d.ly}%`, "--ad": shift[d.anchor],
                "--xm": `${m.lx}%`, "--ym": `${m.ly}%`, "--am": shift[m.anchor],
                "--xp": `${p.lx}%`, "--yp": `${p.ly}%`, "--ap": shift[p.anchor],
              } as CSSProperties;
              return (
                <Fragment key={cn.code}>
                  <span className={`rh-otblip${cn.n >= 10 ? " rh-otbig" : ""}`} style={dot}>
                    {cn.n > 0 ? cn.n : null}
                  </span>
                  <span className="rh-otclab" style={lab}>
                    {cn.label}
                  </span>
                </Fragment>
              );
            })}
            <span className="rh-othome">{egypt > 0 ? egypt : null}</span>
            <span className="rh-othlab">Egypt</span>
          </div>
          <div className="rh-otrows">
            {tours.map((t, i) => {
              const next = cityGeo(t.next_city_name);
              const bearing = next && next.country !== "EG" ? radarPoint(next).bearing : 0;
              const nx = cairoParts(new Date(t.next_show_at));
              // The vertical poster where the tour has one (Dina, 2026-12-20), else the
              // horizontal poster cropped as before, else the owner's photo or initials.
              const tall = t.poster_tall_url ?? null;
              const thumb = tall ?? t.poster_url ?? t.owner_photo_url;
              const tint = TINTS[i % TINTS.length];
              return (
                <Link key={t.id} className="rh-ottrow" href={`/tours/${t.slug}`} style={{ animationDelay: delay(bearing) }}>
                  <span
                    className={`rh-otthumb rh-disp${tall ? " rh-ottall" : ""}`}
                    style={thumb ? undefined : { color: tint, background: `radial-gradient(ellipse 70% 70% at 70% 20%, ${tint}66, transparent 65%), linear-gradient(160deg, #4A1470, #1C0636)` }}
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage
                      <img src={resized(thumb, 384)} alt="" loading="lazy" />
                    ) : (
                      initials(t.owner_name)
                    )}
                  </span>
                  <span className="rh-otinfo">
                    <span className="rh-otown">{t.owner_name}</span>
                    <span className={`rh-ottn${hasArabic(t.name) ? " rh-ar" : ""}`} dir={hasArabic(t.name) ? "rtl" : undefined}>
                      {t.name}
                    </span>
                    <span className="rh-otchip">
                      {nx.day} {SHORT[nx.month - 1]}
                      {t.next_city_name ? ` · ${t.next_city_name}` : ""}
                    </span>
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
