"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sendStat } from "@/components/page-tracker";
import { trackSpotlightClick } from "@/lib/analytics";
import { responsive } from "@/lib/image-url";

export type StageSlide = { id: string; href: string; title: string; poster: string | null };

/** Where a slide sits around the current one: -2 to 2, or null when off stage. */
function offset(i: number, index: number, count: number): number | null {
  let d = (((i - index) % count) + count) % count;
  if (d > count / 2) d -= count;
  return Math.abs(d) <= 2 ? d : null;
}

/**
 * Spotlight, "Radar lock-on" (Dina, 2026-12-12): posters only, the centre one
 * locked by yellow corners and a scan beam, the next ones shrink to the sides.
 * Advances every few seconds (Admin > Settings), pauses on hover, focus and a
 * hidden tab, and stands still with reduced motion. Each poster opens its show.
 */
export function SpotlightStage({ slides, seconds }: { slides: StageSlide[]; seconds: number }) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [still, setStill] = useState(true);
  const touch = useRef<number | null>(null);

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
    if (count < 2 || still || paused || hidden) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), seconds * 1000);
    return () => window.clearTimeout(t);
  }, [count, still, paused, hidden, index, seconds]);

  // A Spotlight placement counts a view the first time its slide is centred in this tab.
  const seen = useRef(new Set<string>());
  const current = slides[index];
  useEffect(() => {
    if (!current || hidden || seen.current.has(current.id)) return;
    seen.current.add(current.id);
    sendStat("spotlight_view", current.id);
  }, [current, hidden]);

  if (count === 0) return null;
  const go = (n: number) => setIndex(((n % count) + count) % count);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      style={{ ["--dwell" as string]: `${seconds}s` }}
    >
      <div
        className="rh-stage"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 40 && count > 1) go(dx < 0 ? index + 1 : index - 1);
        }}
      >
        {slides.map((s, i) => {
          const pos = offset(i, index, count);
          const side = pos !== null && pos !== 0;
          return (
            <Link
              key={s.id}
              href={s.href}
              className="rh-slide"
              data-pos={pos ?? "off"}
              aria-label={`Open the show page: ${s.title}`}
              aria-hidden={pos === 0 ? undefined : true}
              tabIndex={pos === 0 ? undefined : -1}
              onClick={(e) => {
                if (side) {
                  e.preventDefault();
                  go(i);
                  return;
                }
                trackSpotlightClick(s.id, i + 1);
              }}
            >
              {s.poster ? (
                // eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage
                <img {...responsive(s.poster, "(min-width: 768px) 60vw, 100vw")} alt="" loading={Math.abs(pos ?? 9) <= 1 ? "eager" : "lazy"} />
              ) : (
                <span className="rh-slide-none rh-disp">{s.title}</span>
              )}
            </Link>
          );
        })}
        <div className="rh-lock-scan" aria-hidden="true" key={`scan-${index}`}>
          <i />
        </div>
        <div className="rh-lock" aria-hidden="true" key={`lock-${index}`}>
          <span className="c-tl" />
          <span className="c-tr" />
          <span className="c-bl" />
          <span className="c-br" />
        </div>
      </div>
      {count > 1 && (
        <div className="rh-dots">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Show slide ${i + 1} of ${count}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => go(i)}
            >
              <span />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
