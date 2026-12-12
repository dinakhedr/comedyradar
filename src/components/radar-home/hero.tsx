import { SiteHeader } from "@/components/site-header";
import { getCities } from "@/lib/data/home";
import { CityTyper } from "./city-typer";

const DUST: [number, number, number, boolean][] = [
  [30, 70, 0, false], [40, 62, 1.5, false], [58, 74, 3, false], [66, 60, 4.5, true], [48, 80, 6, false],
];

/**
 * Hero (homepage v3, "Spotlight search", Dina 2026-12-12): the whole first screen,
 * with the site header inside it. Two stage lamps sweep their beams over radar
 * rings, a yellow mic stands below, and the scanning pill types city names.
 */
export async function RadarHero() {
  const cities = await getCities();
  const names = cities.map((c) => c.name);
  return (
    <section className="rh-hero" aria-labelledby="rh-hero-title">
      <div className="rh-hero-bg" aria-hidden="true">
        <span className="rh-ring" style={{ top: "66%", left: "-15%", right: "-15%", height: "90%" }} />
        <span className="rh-ring" style={{ top: "76%", left: "6%", right: "6%", height: "70%" }} />
        <span className="rh-ring" style={{ top: "86%", left: "26%", right: "26%", height: "40%" }} />
        <span className="rh-pool" style={{ left: "20%", background: "rgba(255,214,10,.26)" }} />
        <span className="rh-pool p2" style={{ left: "50%", background: "rgba(255,77,141,.24)" }} />
        <span className="rh-beam" style={{ left: "9%", background: "linear-gradient(180deg, rgba(255,214,10,.5), rgba(255,214,10,.03) 88%)" }} />
        <span className="rh-beam b2" style={{ left: "45%", background: "linear-gradient(180deg, rgba(255,77,141,.42), rgba(255,77,141,.03) 88%)" }} />
        <span className="rh-lamp" style={{ left: "32%" }} />
        <span className="rh-lamp" style={{ left: "68%" }} />
        <span className="rh-lamp-glow" style={{ left: "32%", background: "#ffd60a", boxShadow: "0 0 12px 4px rgba(255,214,10,.55)" }} />
        <span className="rh-lamp-glow" style={{ left: "68%", background: "#ff4d8d", boxShadow: "0 0 12px 4px rgba(255,77,141,.5)" }} />
        {DUST.map(([x, y, d, pink]) => (
          <span key={`${x}-${y}`} className="rh-dust" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s`, background: pink ? "#ff4d8d" : undefined }} />
        ))}
        <svg className="rh-mic" viewBox="0 0 80 180" aria-hidden="true">
          <g fill="none" stroke="#FFD60A" strokeWidth="4" strokeLinecap="round">
            <path d="M40 86 V152" />
            <path d="M40 150 L13 176 M40 150 L67 176 M40 150 V176" />
          </g>
          <rect x="33" y="80" width="14" height="9" rx="2" fill="#FFD60A" />
          <g transform="rotate(-12 40 82)">
            <path d="M30 43 H50 L45 80 H35 Z" fill="#FFD60A" />
            <rect x="26" y="4" width="28" height="38" rx="14" fill="#FFD60A" />
            <g stroke="#2B0B4F" strokeOpacity=".45" strokeWidth="1.6">
              <path d="M28 13 H52 M27 20 H53 M27 27 H53 M28 34 H52" />
              <path d="M40 6 V40" />
            </g>
            <rect x="25" y="38" width="30" height="6" rx="3" fill="#2B0B4F" fillOpacity=".35" />
          </g>
        </svg>
      </div>

      <SiteHeader transparentLogo />

      <div className="rh-hero-body">
        <div className="rh-scan-pill" aria-hidden={names.length === 0 || undefined}>
          <span className="rh-radar" aria-hidden="true" />
          <span className="rh-scan-label">Now scanning</span>
          <span className="rh-scan-div" aria-hidden="true" />
          <CityTyper cities={names} />
        </div>
        <h1 id="rh-hero-title" className="rh-h1">
          Your next <span style={{ color: "#ffd60a" }}>laugh</span> is on the radar
        </h1>
        <p className="rh-lede">Find coming shows in your city, follow the comedians you love, never miss a laugh.</p>
      </div>

      <a className="rh-cue-link" href="#shows">
        Scroll for Shows
        <svg className="rh-cue" width="22" height="14" viewBox="0 0 22 14" fill="none" aria-hidden="true">
          <path d="M2 2l9 9 9-9" stroke="#FFD60A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </section>
  );
}
