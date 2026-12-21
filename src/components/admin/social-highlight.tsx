"use client";

import { useState } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { DownloadIcon } from "@/components/icons";
import { ErrorNote } from "@/components/status-note";
import { highlightName, highlightYears, MONTHS, type HighlightMonth } from "@/lib/social/highlight";

const imageUrl = (p: HighlightMonth) => `/api/admin/social/highlight?month=${p.month}&year=${p.year}`;

/**
 * Highlight covers tab of Social images: pick the year and the month, see the
 * cover (and the circle Instagram makes of it), download the PNG.
 */
export function SocialHighlight({ now }: { now: HighlightMonth }) {
  const [pick, setPick] = useState<HighlightMonth>(now);
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");
  const src = imageUrl(pick);
  const failed = failedSrc === src;
  const loading = loadedSrc !== src && !failed;
  const name = highlightName(pick);

  /** The first image can finish before the page is interactive, so onLoad never runs for it. */
  function checkLoaded(img: HTMLImageElement | null) {
    if (!img?.complete || !loading) return;
    if (img.naturalWidth) setLoadedSrc(src);
    else setFailedSrc(src);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="pick-month" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="pick-month" className="text-heading font-extrabold">
          1. Pick the month
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="highlight-year" className={labelCls}>
            Year
          </label>
          <select id="highlight-year" value={pick.year} onChange={(e) => setPick({ ...pick, year: Number(e.target.value) })} className={`${inputCls} min-h-11`}>
            {highlightYears(now.year).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <p id="highlight-month" className={labelCls}>
            Month
          </p>
          <div role="radiogroup" aria-labelledby="highlight-month" className="grid grid-cols-4 gap-2">
            {MONTHS.map((m, i) => {
              const on = pick.month === i + 1;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPick({ ...pick, month: i + 1 })}
                  className={`inline-flex min-h-11 items-center justify-center rounded-button text-[15px] font-extrabold ${on ? "bg-radar-purple text-white" : "border-2 border-radar-purple/25 hover:bg-lavender"}`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section aria-labelledby="make-highlight" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="make-highlight" className="text-heading font-extrabold">
          2. Highlight cover
        </h2>
        <div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-button bg-radar-purple">
          {/* eslint-disable-next-line @next/next/no-img-element -- the generated PNG */}
          <img
            ref={checkLoaded}
            src={src}
            alt={`Highlight cover for ${name}`}
            width={1080}
            height={1080}
            onLoad={() => setLoadedSrc(src)}
            onError={() => setFailedSrc(src)}
            className="h-full w-full"
          />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-radar-purple/70 text-sm font-bold text-white" aria-live="polite">
              Making the image&hellip;
            </div>
          )}
        </div>
        {failed && <ErrorNote>The image could not be made. Please try again.</ErrorNote>}
        <div className="flex items-center gap-4">
          <div className="h-[76px] w-[76px] shrink-0 overflow-hidden rounded-full bg-radar-purple">
            {/* Shown once the big picture has loaded, so the image is made only once. */}
            {loadedSrc && (
              // eslint-disable-next-line @next/next/no-img-element -- the generated PNG
              <img src={loadedSrc} alt="" width={76} height={76} className="h-full w-full" />
            )}
          </div>
          <p className="flex min-w-0 flex-col text-sm">
            <span className="text-[15px] font-extrabold">How it looks on your profile</span>
            <span>
              Highlight name: <b>{name}</b>
            </span>
          </p>
        </div>
        <a href={`${src}&download=1`} className={`${yellowBtn} self-start`}>
          <DownloadIcon />
          Download PNG
        </a>
      </section>
    </div>
  );
}
