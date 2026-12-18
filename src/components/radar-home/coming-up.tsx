import Link from "next/link";
import { getHomeSettings } from "@/lib/data/home";
import { getWeekShows } from "@/lib/data/radar-home";
import type { ShowRow } from "@/lib/data/types";
import { cairoMidnight, cairoParts, formatTime } from "@/lib/dates";
import { hasArabic } from "@/lib/seo";
import { cardActs, joinNames, showCountry, showHref } from "@/lib/show-display";
import { WeekScan, type ScanCard, type ScanDay } from "./week-scan";
import { pageNow } from "@/lib/page-clock";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function header() {
  return (
    <div className="rh-head">
      <h2 id="rh-cu-title" className="rh-h2 rh-disp">
        Coming up <span style={{ color: "#ffd60a" }}>this week</span>
      </h2>
      <Link className="rh-see" href="/shows">
        See all shows
      </Link>
    </div>
  );
}

function searchBar() {
  return (
    <form className="rh-srch" action="/search" role="search">
      <span className="rh-ricon" aria-hidden="true">
        <i />
      </span>
      <label htmlFor="rh-search" className="rh-sr">
        Search shows, comedians, groups or venues
      </label>
      <input id="rh-search" name="q" type="search" placeholder="Search a comedian, group, show or venue" autoComplete="off" />
      <button className="go" type="submit" aria-label="Scan the radar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span>Scan the radar</span>
      </button>
    </form>
  );
}

function toCard(show: ShowRow, todayKey: string): ScanCard {
  const starts = new Date(show.starts_at);
  const p = cairoParts(starts);
  const tonight = `${p.year}-${p.month}-${p.day}` === todayKey;
  // Only comedians, never a group, club or organiser (Dina, 2026-12-18).
  const acts = cardActs(show);
  const who = joinNames(acts.lead ? [acts.lead, ...acts.rest] : acts.rest);
  return {
    id: show.id,
    href: showHref(show),
    title: show.title,
    arabic: hasArabic(show.title),
    who,
    sub: [show.venue_name, show.city_name].filter(Boolean).join(" – "),
    poster: show.poster_url,
    // Short month ("17 DEC") so long country names fit on the strip (Dina, 2026-12-17, option B).
    dayLabel: tonight ? "TONIGHT" : `${p.day} ${MONTHS[p.month - 1].slice(0, 3).toUpperCase()}`,
    time: formatTime(starts),
    tonight,
    country: showCountry(show),
  };
}

/** Coming up this week: today and the six days after it, in Cairo time. */
export async function RadarComingUp() {
  const now = await pageNow();
  const t = cairoParts(now);
  const midnights = Array.from({ length: 8 }, (_, i) => cairoMidnight(t.year, t.month, t.day + i));
  const [settings, shows] = await Promise.all([
    getHomeSettings(),
    getWeekShows(midnights[0].toISOString(), midnights[7].toISOString()),
  ]);
  const todayKey = `${t.year}-${t.month}-${t.day}`;
  const days: ScanDay[] = midnights.slice(0, 7).map((m, i) => {
    // Noon of the day, to read its date safely in Cairo.
    const p = cairoParts(new Date(m.getTime() + 12 * 3600_000));
    const key = `${p.year}-${p.month}-${p.day}`;
    return {
      key,
      tick: i === 0 ? "TONIGHT" : `${DAYS[p.weekday].slice(0, 3).toUpperCase()} ${p.day}`,
      long: `${DAYS[p.weekday]} ${p.day} ${MONTHS[p.month - 1]}`,
      weekday: DAYS[p.weekday],
      tonight: i === 0,
      cards: shows
        .filter((s) => {
          const sp = cairoParts(new Date(s.starts_at));
          return `${sp.year}-${sp.month}-${sp.day}` === key;
        })
        .map((s) => toCard(s, todayKey)),
    };
  });

  return (
    <section className="rh-sec" aria-labelledby="rh-cu-title">
      <div className="rh-wrap">
        {header()}
        {searchBar()}
        <WeekScan days={days} sweepSeconds={settings.comingUpScanSeconds} />
        <div className="rh-cu-foot">
          <Link className="rh-more" href="/shows">
            See all upcoming shows
          </Link>
        </div>
      </div>
    </section>
  );
}

/** While the week loads: the header, the search bar and an empty rail. */
export function RadarComingUpSkeleton() {
  return (
    <section className="rh-sec" aria-labelledby="rh-cu-title">
      <div className="rh-wrap">
        {header()}
        {searchBar()}
        <div className="rh-rail" aria-hidden="true">
          <div className="ln" />
        </div>
        <div style={{ minHeight: 420 }} />
      </div>
    </section>
  );
}
