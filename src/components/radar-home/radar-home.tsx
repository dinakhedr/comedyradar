import type { CSSProperties, ReactNode } from "react";
import { Suspense } from "react";
import { RadarCityBand } from "./city-band";
import { RadarComingUp, RadarComingUpSkeleton } from "./coming-up";
import { RadarHero } from "./hero";
import { RadarNewsletter } from "./newsletter";
import { RadarOnTour } from "./on-tour";
import { RadarSpotlight } from "./spotlight";
import { RadarTrack } from "./track";
import { RadarVenues } from "./venues";
import "./radar-home.css";

/*
 * Background tints C, "Glow and scan seams" (Dina, 2026-12-12): the bands
 * alternate two purples, each with a soft glow, blended into each other, and
 * a line with a moving yellow dot marks every join. The newsletter stays yellow.
 */
const A = "#2B0B4F";
const B = "#321060";
const MID = "#2E0D57";
const BANDS: { color: string; glow: string }[] = [
  { color: A, glow: "transparent" },
  { color: B, glow: "rgba(255,77,141,.16)" },
  { color: A, glow: "rgba(46,196,182,.14)" },
  { color: B, glow: "rgba(185,140,255,.18)" },
  { color: A, glow: "rgba(255,77,141,.14)" },
  { color: B, glow: "rgba(255,214,10,.10)" },
];

function Band({ n, children, id }: { n: number; children: ReactNode; id?: string }) {
  const { color, glow } = BANDS[n];
  const top = n === 0 ? color : MID;
  const bottom = n === BANDS.length - 1 ? color : MID;
  const style = {
    "--glow": glow,
    "--bg": `linear-gradient(180deg, ${top} 0, ${color} 22%, ${color} 78%, ${bottom} 100%)`,
  } as CSSProperties;
  return (
    <div className="rh-band" style={style} id={id}>
      {n > 0 && (
        <div className="rh-seam" aria-hidden="true">
          <i style={{ animationDelay: `${-n * 1.7}s` }} />
        </div>
      )}
      {children}
    </div>
  );
}

/** Homepage v3, "radar and scanning" (mockup confirmed by Dina, 2026-12-12). */
export function RadarHome() {
  return (
    <main className="rh">
      <Band n={0}>
        <RadarHero />
        <RadarCityBand />
      </Band>
      <span id="shows" aria-hidden="true" />
      <Band n={1}>
        <RadarSpotlight />
      </Band>
      <Band n={2}>
        <Suspense fallback={<RadarComingUpSkeleton />}>
          <RadarComingUp />
        </Suspense>
      </Band>
      <Band n={3}>
        <RadarOnTour />
      </Band>
      <Band n={4}>
        <RadarTrack />
      </Band>
      <Band n={5}>
        <RadarVenues />
      </Band>
      <div className="rh-band rh-band-nl">
        <div className="rh-seam" aria-hidden="true">
          <i />
        </div>
        <RadarNewsletter />
      </div>
    </main>
  );
}
