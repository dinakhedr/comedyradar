"use client";

import { useEffect, useMemo, useState } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { CopyIcon, DownloadIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { flagOf } from "@/lib/countries";
import { showDateParts, type PosterFrame } from "@/lib/social/show-post";
import { instagramHandle } from "@/lib/social/text";
import { DEFAULT_TOUR_FRAME, TOUR_DESIGNS, TOUR_MAX_DATES, tourPostCaption, tourSummary, type TourDesign, type TourPost, type TourPostDate } from "@/lib/social/tour-post";
import { PosterControls } from "./social-show";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u064B-\u065F\u0670\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const CAPTION_MAX = 2200;

function imageUrl(id: string, design: TourDesign, dates: TourPostDate[], frame: PosterFrame, photoFrame: boolean) {
  const u = new URLSearchParams({ design });
  if (design === "b" && !photoFrame) u.set("frame", "0");
  if (frame.zoom !== DEFAULT_TOUR_FRAME.zoom) u.set("zoom", String(frame.zoom));
  if (frame.x !== DEFAULT_TOUR_FRAME.x) u.set("posX", String(frame.x));
  if (frame.y !== DEFAULT_TOUR_FRAME.y) u.set("posY", String(frame.y));
  // Ids only have letters, digits and dashes, so the commas can stay readable.
  return `/api/admin/social/tour/${encodeURIComponent(id)}?${u}&dates=${dates.map((d) => d.id).join(",")}`;
}

/**
 * Tour tab of Social images: pick a tour, tick the dates to announce (all are
 * ticked at first), try the three designs, download the PNG and copy the caption.
 */
export function SocialTour({ tours, initialId, initialDesign }: { tours: TourPost[]; initialId: string; initialDesign: TourDesign }) {
  const [id, setId] = useState(initialId);
  const [design, setDesign] = useState<TourDesign>(initialDesign);
  const [q, setQ] = useState("");
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [frame, setFrame] = useState<PosterFrame>(DEFAULT_TOUR_FRAME);
  const [photoFrame, setPhotoFrame] = useState(true);

  const tour = tours.find((t) => t.id === id) ?? null;
  const dates = useMemo(() => (tour ? tour.dates.filter((d) => !off.has(d.id)) : []), [tour, off]);
  const matches = useMemo(() => {
    const n = norm(q);
    return n ? tours.filter((t) => norm(t.performer.name).includes(n) || norm(t.name).includes(n)) : tours;
  }, [tours, q]);

  function remember(tourId: string, d: TourDesign) {
    const u = new URLSearchParams({ tab: "tour", ...(tourId ? { tour: tourId } : {}), design: d });
    window.history.replaceState(window.history.state, "", `/admin/social?${u}`);
  }
  function pickTour(t: TourPost) {
    if (t.id === id) return;
    setId(t.id);
    setOff(new Set());
    setFrame(DEFAULT_TOUR_FRAME);
    remember(t.id, design);
  }
  function pickDesign(d: TourDesign) {
    setDesign(d);
    remember(id, d);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="pick-tour" className={`${card} flex min-w-0 flex-col gap-4`}>
          <h2 id="pick-tour" className="text-heading font-extrabold">
            1. Pick a tour
          </h2>
          <div className="flex flex-col gap-1">
            <label htmlFor="tour-q" className={labelCls}>
              Search
            </label>
            <input id="tour-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tour, comedian or group" autoComplete="off" className={`${inputCls} min-h-11`} />
          </div>
          {tours.length === 0 ? (
            <p className="text-radar-purple/80">No published tours with upcoming dates yet.</p>
          ) : matches.length === 0 ? (
            <p className="text-radar-purple/80">No tours match this search.</p>
          ) : (
            <ul aria-label="Tours" className="-mx-2 flex max-h-[320px] flex-col overflow-y-auto">
              {matches.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => pickTour(t)}
                    aria-pressed={t.id === id}
                    className={`flex min-h-12 w-full flex-col gap-0.5 rounded-button px-2 py-2 text-left ${t.id === id ? "bg-spotlight-yellow" : "hover:bg-lavender"}`}
                  >
                    <span className="font-extrabold break-words">{t.performer.name}</span>
                    <span className="break-words">{t.name}</span>
                    <span className="text-sm font-bold text-radar-purple/80">{tourSummary(t.dates)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {tour && <DatesBox dates={tour.dates} off={off} onChange={setOff} />}
      </div>

      <section aria-labelledby="make-tour" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="make-tour" className="text-heading font-extrabold">
          {tour ? "3. Tour image" : "Tour image"}
        </h2>
        {!tour ? (
          <p className="text-radar-purple/80">Pick a tour to see the image.</p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Design" className="flex flex-wrap gap-2">
              {TOUR_DESIGNS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  role="radio"
                  aria-checked={design === d.value}
                  onClick={() => pickDesign(d.value)}
                  className={`inline-flex min-h-11 items-center rounded-button px-3 text-[15px] font-extrabold ${design === d.value ? "bg-radar-purple text-white" : "border-2 border-radar-purple/25 hover:bg-lavender"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {design === "b" && tour.performer.photo_url && (
              <label className="flex min-h-11 items-center gap-2 text-[15px] font-bold">
                <input type="checkbox" checked={photoFrame} onChange={(e) => setPhotoFrame(e.target.checked)} className="h-5 w-5 accent-radar-purple" />
                Purple frame around the photo
              </label>
            )}
            {dates.length === 0 ? (
              <p className="text-radar-purple/80">Tick at least one date to see the image.</p>
            ) : dates.length > TOUR_MAX_DATES ? (
              <ErrorNote>
                One image fits up to {TOUR_MAX_DATES} dates and {dates.length} are ticked. Untick some, then make a second image for the rest.
              </ErrorNote>
            ) : (
              <Preview url={imageUrl(tour.id, design, dates, frame, photoFrame)} alt={`Tour image for ${tour.performer.name}, ${tour.name}`} />
            )}
            {tour.performer.photo_url ? (
              <PosterControls frame={frame} onChange={setFrame} noun="Photo" standard={DEFAULT_TOUR_FRAME} />
            ) : (
              <p className="text-sm text-radar-purple/75">This {tour.performer.kind} has no photo, so its place is plain purple. Add one on the profile.</p>
            )}
          </>
        )}
      </section>
      {tour && <CaptionBox key={tour.id} tour={tour} dates={dates} />}
    </div>
  );
}

/** The dates of the tour with a Select all box (a dash when only some are ticked). */
function DatesBox({ dates, off, onChange }: { dates: TourPostDate[]; off: ReadonlySet<string>; onChange: (off: ReadonlySet<string>) => void }) {
  const on = dates.filter((d) => !off.has(d.id)).length;
  const all = on === dates.length;
  return (
    <section aria-labelledby="tour-dates" className={`${card} flex min-w-0 flex-col gap-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="tour-dates" className="text-heading font-extrabold">
          2. Choose the dates
        </h2>
        <p aria-live="polite" className="text-sm font-extrabold">
          {on} of {dates.length} picked
        </p>
      </div>
      <div className="flex flex-col">
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-button bg-lavender px-3 font-extrabold">
          <input
            type="checkbox"
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = on > 0 && !all;
            }}
            onChange={() => onChange(all ? new Set(dates.map((d) => d.id)) : new Set())}
            className="h-5 w-5 shrink-0 accent-radar-purple"
          />
          Select all
        </label>
        <ul aria-label="Dates" className="flex max-h-[490px] flex-col overflow-y-auto">
          {dates.map((d) => {
            const p = showDateParts(d.startsAt);
            return (
              <li key={d.id} className="border-b border-radar-purple/10 last:border-0">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-lavender/60">
                  <input
                    type="checkbox"
                    checked={!off.has(d.id)}
                    onChange={(e) => {
                      const next = new Set(off);
                      if (e.target.checked) next.delete(d.id);
                      else next.add(d.id);
                      onChange(next);
                    }}
                    className="h-5 w-5 shrink-0 accent-radar-purple"
                  />
                  <span className="w-[92px] shrink-0 text-[15px] font-extrabold">
                    {p.weekdayLong.slice(0, 3)} {p.day} {p.monthLong.slice(0, 3)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="font-extrabold break-words">{d.city}</span>
                    <span className="text-sm break-words text-radar-purple/80">
                      {d.country}
                      {d.soldOut && <b> · Sold out</b>}
                    </span>
                  </span>
                  {d.countryCode && <span aria-hidden="true">{flagOf(d.countryCode)}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The generated PNG. It waits until the ticking or sliding stops before asking for a new one. */
function Preview({ url, alt }: { url: string; alt: string }) {
  const [shown, setShown] = useState(url);
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setShown(url), 500);
    return () => clearTimeout(t);
  }, [url]);
  const failed = failedSrc === url;
  const loading = loadedSrc !== url && !failed;
  return (
    <>
      <div className="relative mx-auto aspect-[1080/1350] w-full max-w-[400px] overflow-hidden rounded-button bg-radar-purple">
        {/* eslint-disable-next-line @next/next/no-img-element -- the generated PNG */}
        <img src={shown} alt={alt} width={1080} height={1350} onLoad={() => setLoadedSrc(shown)} onError={() => setFailedSrc(shown)} className="h-full w-full" />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-radar-purple/70 text-sm font-bold text-white" aria-live="polite">
            Making the image&hellip;
          </div>
        )}
      </div>
      {failed && <ErrorNote>The image could not be made. Please try again.</ErrorNote>}
      <a href={`${url}&download=1`} className={`${yellowBtn} self-start`}>
        <DownloadIcon />
        Download PNG
      </a>
    </>
  );
}

/** Instagram caption with the ticked dates: edit the words, copy. */
function CaptionBox({ tour, dates }: { tour: TourPost; dates: TourPostDate[] }) {
  const auto = tourPostCaption(tour, dates);
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const text = edited && edited.base === auto ? edited.text : auto;
  const [copied, setCopied] = useState(0);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setCopied((n) => n + 1);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section aria-labelledby="tour-caption" className={`${card} flex min-w-0 flex-col gap-4 lg:col-span-2 xl:col-span-1`}>
      <h2 id="tour-caption" className="text-heading font-extrabold">
        4. Instagram caption
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor="tour-caption-text" className={labelCls}>
          Caption
        </label>
        <textarea
          id="tour-caption-text"
          value={text}
          onChange={(e) => setEdited({ base: auto, text: e.target.value })}
          rows={18}
          maxLength={CAPTION_MAX}
          aria-describedby="tour-caption-help"
          className="w-full rounded-button border-2 border-radar-purple/25 bg-white px-4 py-3 text-base text-radar-purple focus:border-radar-purple"
        />
        <p id="tour-caption-help" className="text-xs text-radar-purple/70">
          The caption lists the dates you ticked. Ticking other dates starts it again.
          {!instagramHandle(tour.performer.instagram_url) && ` This ${tour.performer.kind} has no Instagram link, so the Follow line is left out.`}
        </p>
      </div>
      <button type="button" onClick={copy} className={`${yellowBtn} self-start`}>
        <CopyIcon />
        Copy caption
      </button>
      {copied > 0 && <SuccessNote key={copied}>Caption copied.</SuccessNote>}
      {failed && <ErrorNote>Could not copy. Select the text and copy it instead.</ErrorNote>}
    </section>
  );
}
