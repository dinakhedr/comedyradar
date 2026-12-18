"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { resized } from "@/lib/image-url";

export type DialVenue = {
  id: string;
  name: string;
  href: string;
  logo: string | null;
  place: string;
  country: string;
  flag: string;
  upcoming: number;
};

const PIN = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF4D8D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rh-pin">
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

/**
 * Venues, "Radar dial" with the readout panel (Dina, 2026-12-12, B2): the
 * sweep turns behind one venue's logo, its name in yellow and a readout of
 * city, country and upcoming shows. Seconds a venue come from Admin > Settings >
 * Homepage (default 3.5). Pauses on hover.
 */
export function VenueDial({ venues, seconds = 3.5 }: { venues: DialVenue[]; seconds?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setStill(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (still || paused || venues.length < 2) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % venues.length), seconds * 1000);
    return () => window.clearTimeout(t);
  }, [still, paused, i, venues.length, seconds]);

  const v = venues[i];
  return (
    <div
      className="rh-vnpause"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
    >
      <div className="rh-vn">
        <div className="rh-vnradar" aria-hidden="true" style={{ ["--per" as string]: `${seconds}s` }} />
        <div className="rh-vnsl" key={v.id}>
          <Link className="rh-vnlogo" href={v.href} tabIndex={-1} aria-hidden="true">
            {v.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logos come from Supabase Storage
              <img src={resized(v.logo, 256)} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className="none rh-disp">{v.name.slice(0, 1)}</span>
            )}
          </Link>
          <div className="rh-vntx">
            <Link className="rh-vnnm rh-disp" href={v.href}>
              {v.name}
            </Link>
            <div className="rh-vnpanel">
              <div className="rh-vnr">
                <span className="rh-vnl">City</span>
                <span className="rh-vnv">
                  {PIN}
                  {v.place}
                </span>
              </div>
              <div className="rh-vnr">
                <span className="rh-vnl">Country</span>
                <span className="rh-vnv">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small flag files */}
                  <img className="rh-vnflag" src={v.flag} alt="" />
                  {v.country}
                </span>
              </div>
              <div className="rh-vnr">
                <span className="rh-vnl">Shows</span>
                <span className={`rh-vnv ${v.upcoming > 0 ? "up" : "none"}`}>
                  {v.upcoming > 0 ? `${v.upcoming} upcoming` : "None right now"}
                </span>
              </div>
            </div>
            <div>
              <Link className="rh-btn y" href={v.href}>
                See shows
              </Link>
            </div>
          </div>
        </div>
      </div>
      {venues.length > 1 && (
        <div className="rh-vndots">
          {venues.map((x, n) => (
            <button key={x.id} type="button" aria-label={`Show ${x.name}`} aria-current={n === i ? "true" : undefined} onClick={() => setI(n)}>
              <i />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
