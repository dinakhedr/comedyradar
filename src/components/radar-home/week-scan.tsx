"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CountryFlag } from "../country-flag";
import { resized } from "@/lib/image-url";

export type ScanCard = {
  id: string;
  href: string;
  title: string;
  arabic: boolean;
  who: string;
  sub: string;
  poster: string | null;
  /** "TONIGHT" or "15 DECEMBER". */
  dayLabel: string;
  time: string;
  tonight: boolean;
  /** Flag + country of the show (Dina, 2026-12-15, every country listed). */
  country: { code: string; label: string } | null;
};

export type ScanDay = {
  key: string;
  /** "TONIGHT" or "SAT 13" on the rail. */
  tick: string;
  /** "Friday 12 December". */
  long: string;
  /** "Saturday". */
  weekday: string;
  tonight: boolean;
  cards: ScanCard[];
};

const TICKET = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 9a3 3 0 0 0 0 6v3h18v-3a3 3 0 0 0 0-6V6H3z" />
    <path d="M14 6v12" strokeDasharray="2 3" />
  </svg>
);

function Card({ c }: { c: ScanCard }) {
  return (
    <Link className="rh-card" href={c.href}>
      <span className="rh-card-img">
        {c.poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage
          <img src={resized(c.poster, 640)} alt="" loading="lazy" />
        ) : (
          <span className={`rh-card-ph rh-disp${c.arabic ? " rh-ar" : ""}`} dir={c.arabic ? "rtl" : undefined}>
            {c.title}
          </span>
        )}
      </span>
      <span className={`rh-strip${c.tonight ? " tn" : ""}`}>
        {c.tonight && <span className="rh-live" aria-hidden="true" />}
        {c.dayLabel}
        <i aria-hidden="true" />
        {c.time}
        {c.country && (
          <span className="rh-ctry">
            <CountryFlag code={c.country.code} className="h-[15px] w-5 shrink-0" />
            <span>{c.country.label.toUpperCase()}</span>
          </span>
        )}
      </span>
      <span className="rh-card-body">
        <span className={`rh-when${c.tonight ? " tn" : ""}`}>
          {c.tonight && <span className="rh-live" aria-hidden="true" />}
          {c.dayLabel} · {c.time}
        </span>
        <span className={`rh-ttl${c.arabic ? " rh-ar" : ""}`} dir={c.arabic ? "rtl" : undefined}>
          {c.title}
        </span>
        {c.who && <span className="rh-who">{c.who}</span>}
        {c.sub && (
          <span className="rh-sub">
            {/* Phone (option D): flag before the place, country at the end. */}
            {c.country && <CountryFlag code={c.country.code} className="rh-sub-flag mr-1.5 h-[11px] w-[15px] align-[-1px]" />}
            {c.sub}
            {c.country && <span className="rh-sub-ctry">, {c.country.label}</span>}
          </span>
        )}
        <span className="rh-tk">
          {TICKET}
          Get tickets
        </span>
      </span>
    </Link>
  );
}

function Empty({ day }: { day: ScanDay }) {
  return (
    <div className="rh-empty">
      <svg width="84" height="84" viewBox="0 0 84 84" fill="none" aria-hidden="true">
        <circle cx="42" cy="42" r="40" fill="#3D1470" stroke="#5A2A86" strokeWidth="2" />
        <rect x="31" y="18" width="18" height="30" rx="9" fill="#FFD60A" />
        <path d="M33 26h14M33 32h14M33 38h14" stroke="#2B0B4F" strokeWidth="2" strokeLinecap="round" opacity=".45" />
        <path d="M25 40a15 15 0 0 0 30 0" stroke="#FFD60A" strokeWidth="3" strokeLinecap="round" />
        <path d="M40 55v9M31 66h18" stroke="#FFD60A" strokeWidth="3" strokeLinecap="round" />
        <g className="rh-zz" fill="#FF4D8D" fontFamily="var(--font-luckiest-guy), Impact, sans-serif">
          <text x="56" y="26" fontSize="13">z</text>
          <text x="63" y="17" fontSize="10">z</text>
        </g>
      </svg>
      <b>{day.tonight ? "No shows tonight" : `No shows on ${day.long}`}</b>
      <span>
        The mic is resting {day.tonight ? "tonight" : `on ${day.weekday}`}. Pick another day above, or{" "}
        <Link className="rh-elink" href="/shows">
          see all upcoming shows
        </Link>
        .
      </span>
    </div>
  );
}

/**
 * Coming up this week, "Timeline scan" (Dina, 2026-12-12): a scanner runs dot
 * to dot along the seven days and the panel below shows that day's shows.
 * The full sweep takes the seconds set in Admin > Settings. It keeps running
 * while the cursor is over the section (Dina, 2026-12-12); picking a day stops
 * it until "Resume scan".
 */
export function WeekScan({ days, sweepSeconds }: { days: ScanDay[]; sweepSeconds: number }) {
  const [day, setDay] = useState(0);
  const [manual, setManual] = useState(false);
  const [still, setStill] = useState(false);
  const [hidden, setHidden] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const per = Math.max(1, sweepSeconds / days.length);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(mq.matches);
    update();
    mq.addEventListener("change", update);
    const vis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", vis);
    return () => {
      mq.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  useEffect(() => {
    if (manual || still || hidden || days.length < 2) return;
    const t = window.setTimeout(() => setDay((d) => (d + 1) % days.length), per * 1000);
    return () => window.clearTimeout(t);
  }, [manual, still, hidden, day, per, days.length]);

  const current = days[day];
  const pick = (i: number) => {
    setManual(true);
    setDay(i);
  };
  const left = (i: number) => `${3 + i * (94 / Math.max(days.length - 1, 1))}%`;
  const auto = !manual && !still;

  return (
    <div>
      <div className="rh-rail" role="group" aria-label="Days this week">
        <div className="ln" aria-hidden="true" />
        <span className="rh-scanner" aria-hidden="true" style={{ left: left(day), ["--move" as string]: `${Math.min(per * 0.6, 1.4)}s` }} />
        {days.map((d, i) => (
          <button
            key={d.key}
            type="button"
            className={`rh-tick${d.tonight ? " tn" : ""}${i === day ? " on" : ""}`}
            aria-pressed={i === day}
            aria-label={`Show ${d.long}`}
            style={{ left: left(i) }}
            onClick={() => pick(i)}
          >
            <span>{d.tick}</span>
            <b aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="rh-hint">
        Choose a day to stop the scan on it.
        {manual && !still && (
          <button type="button" className="rh-resume" onClick={() => setManual(false)}>
            Resume scan
          </button>
        )}
      </p>
      <div
        ref={panelRef}
        key={current.key}
        className="rh-panel"
        aria-live={auto ? "off" : "polite"}
        aria-label={current.long}
      >
        <div className={`rh-phead${current.tonight ? " tn" : ""}`}>
          <span>{current.tonight ? `Tonight, ${current.long}` : current.long}</span>
          <small>
            {current.cards.length} {current.cards.length === 1 ? "show" : "shows"}
          </small>
        </div>
        {current.cards.length === 0 ? (
          <Empty day={current} />
        ) : (
          <div className="rh-grid4">
            {current.cards.map((c) => (
              <Card key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
