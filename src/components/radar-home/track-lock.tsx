"use client";

import Link from "next/link";
import { VerifiedMark } from "../verified/verified-seal";
import { useEffect, useState } from "react";
import { trackTrackClick } from "@/lib/analytics";
import type { TrackComedian } from "@/lib/data/radar-home";
import { resized } from "@/lib/image-url";

const GROUP = 6;

/**
 * Comedians to track, "Lock-on" (Dina, 2026-12-12): six at a time in a
 * purple-and-yellow duotone; the lock moves from photo to photo, the locked one
 * grows and shows its real colours, then the next six come in. Pauses on hover.
 * How long the lock stays on each comedian is set in Admin > Settings > Homepage.
 */
export function TrackLock({ people, seconds = 1.9 }: { people: TrackComedian[]; seconds?: number }) {
  const groups = Math.max(1, Math.ceil(people.length / GROUP));
  const [group, setGroup] = useState(0);
  const [lock, setLock] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 767px)");
    const update = () => {
      setStill(mq.matches);
      setPhone(narrow.matches);
    };
    update();
    mq.addEventListener("change", update);
    narrow.addEventListener("change", update);
    return () => {
      mq.removeEventListener("change", update);
      narrow.removeEventListener("change", update);
    };
  }, []);

  const shown = people.slice(group * GROUP, group * GROUP + GROUP);
  // Seconds per comedian from Admin > Settings > Homepage (default 1.9, about
  // 11.3 seconds for six); a phone runs a little faster, at 80%.
  const step = (phone ? seconds * 0.8 : seconds) * 1000;

  useEffect(() => {
    if (still || paused || people.length < 2) return;
    const t = window.setTimeout(() => {
      if (lock + 1 < shown.length) setLock(lock + 1);
      else {
        setLock(0);
        setGroup((g) => (g + 1) % groups);
      }
    }, step);
    return () => window.clearTimeout(t);
  }, [still, paused, lock, shown.length, groups, step, people.length]);

  return (
    <div className="rh-ct-lane" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="rh-ct-row" key={group}>
        {shown.map((p, i) => (
          <Link
            key={p.id}
            href={`/comedians/${p.slug}`}
            className={`rh-ct-it${i === lock ? " on" : ""}`}
            onClick={() => trackTrackClick("comedian", p.slug)}
          >
            <span className="rh-ct-tgt">
              <span className="rh-ct-brk" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              {p.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- photos come from Supabase Storage
                <img className="rh-ct-ph" src={resized(p.photo_url, 256)} alt="" loading="lazy" />
              ) : (
                <span className="rh-ct-ph none rh-disp" aria-hidden="true">
                  {p.name.slice(0, 1)}
                </span>
              )}
              <i className="rh-ct-ov" aria-hidden="true" />
              <i className="rh-ct-ov sh" aria-hidden="true" />
            </span>
            <span className="rh-ct-nm">
              {p.name}
              <VerifiedMark kind="comedian" slug={p.slug} size={15} className="ml-1" />
            </span>
            {p.country_name && (
              <span className="rh-ct-cty">
                <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
                  <path d="M6 0C2.7 0 0 2.6 0 5.8 0 10.2 6 14 6 14s6-3.8 6-8.2C12 2.6 9.3 0 6 0Zm0 8a2.2 2.2 0 1 1 0-4.4A2.2 2.2 0 0 1 6 8Z" fill="#FF4D8D" />
                </svg>
                {p.country_name}
              </span>
            )}
          </Link>
        ))}
      </div>
      <div className="rh-ct-track" aria-hidden="true">
        <span className="rh-ct-dot" style={{ left: `${((lock + 0.5) / GROUP) * 100}%` }} />
      </div>
      {groups > 1 && (
        <div className="rh-pagers" aria-hidden="true">
          {Array.from({ length: groups }, (_, i) => (
            <i key={i} className={i === group ? "on" : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
