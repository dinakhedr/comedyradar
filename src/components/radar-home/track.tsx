import Link from "next/link";
import { getHomeSettings } from "@/lib/data/home";
import { getTrackComedians } from "@/lib/data/radar-home";
import { TrackLock } from "./track-lock";

/** Comedians to track: comedians only, how many is set in Admin > Settings. */
export async function RadarTrack() {
  const settings = await getHomeSettings();
  const people = await getTrackComedians(settings.trackCount);
  if (people.length === 0) return null;
  return (
    <section className="rh-sec" aria-labelledby="rh-ct-title">
      <div className="rh-wrap">
        <div className="rh-head">
          <h2 id="rh-ct-title" className="rh-h2 rh-disp">
            Comedians to <span style={{ color: "#ffd60a" }}>track</span>
          </h2>
          <Link className="rh-see" href="/comedians">
            See All Comedians
          </Link>
        </div>
        <TrackLock people={people} seconds={settings.trackLockSeconds} />
      </div>
    </section>
  );
}
