"use client";

import { useEffect, useMemo, useState } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, outlineBtn, yellowBtn } from "@/components/dashboard/ui";
import { CopyIcon, DownloadIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { byCountryName, flagOf } from "@/lib/countries";
import { formatShowDate } from "@/lib/dates";
import { instagramHandle } from "@/lib/social/text";
import { DEFAULT_POSTER_FRAME, defaultLead, isClubShow, showDateParts, SHOW_POST_TEMPLATES, showPostCaption, type PosterFrame, type ShowPost, type ShowPostLead, type ShowPostTemplate } from "@/lib/social/show-post";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[ً-ٰٟ̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const CAPTION_MAX = 2200;

function imageUrl(id: string, frame: PosterFrame, lead: ShowPostLead, download = false) {
  const u = new URLSearchParams();
  u.set("lead", lead);
  if (frame.zoom !== DEFAULT_POSTER_FRAME.zoom) u.set("zoom", String(frame.zoom));
  if (frame.x !== DEFAULT_POSTER_FRAME.x) u.set("posX", String(frame.x));
  if (frame.y !== DEFAULT_POSTER_FRAME.y) u.set("posY", String(frame.y));
  if (download) u.set("download", "1");
  const qs = u.toString();
  return `/api/admin/social/show/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`;
}

/** The show's day in Cairo (yyyy-mm-dd), for the date range filter. */
const dayOf = (s: ShowPost) => showDateParts(s.startsAt, s.timeZone).ymd;

/**
 * Show tab of Social images: pick a show (a comedian, or a club / group with
 * its lineup), see the image, frame the poster, download the PNG or copy its link, and copy a caption.
 */
export function SocialShow({ shows, initialId }: { shows: ShowPost[]; initialId: string }) {
  const [id, setId] = useState(initialId);
  const picked = shows.find((s) => s.id === id) ?? null;
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [past, setPast] = useState(false);
  const [now] = useState(() => Date.now());
  const [frame, setFrame] = useState<PosterFrame>(DEFAULT_POSTER_FRAME);
  const [debouncedFrame, setDebouncedFrame] = useState<PosterFrame>(DEFAULT_POSTER_FRAME);
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");
  const [copied, setCopied] = useState(0);
  const [copyFailed, setCopyFailed] = useState(false);
  // "Big name" toggle (Dina, 2026-12-08): null = the show's default.
  const [leadChoice, setLeadChoice] = useState<ShowPostLead | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedFrame(frame), 400);
    return () => clearTimeout(t);
  }, [frame]);

  const countries = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of shows) if (s.countryCode && !seen.has(s.countryCode)) seen.set(s.countryCode, s.country);
    return [...seen].map(([code, name]) => ({ code, name })).sort(byCountryName);
  }, [shows]);
  const cities = useMemo(
    () => [...new Set(shows.filter((s) => !country || s.countryCode === country).map((s) => s.city).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [shows, country],
  );

  const matches = useMemo(() => {
    const n = norm(q);
    const list = shows.filter((s) => {
      if (!past && new Date(s.startsAt).getTime() < now) return false;
      if (country && s.countryCode !== country) return false;
      if (city && s.city !== city) return false;
      const day = dayOf(s);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (!n) return true;
      return [s.performer.name, s.performer.name_ar ?? "", s.title, s.tourName ?? "", ...s.lineup.flatMap((c) => [c.name, c.name_ar ?? ""])].some((v) => v && norm(v).includes(n));
    });
    // Upcoming: soonest first. With past shows: newest first, so recent ones are near the top.
    return past ? [...list].reverse() : list;
  }, [shows, q, country, city, from, to, past, now]);

  const filtered = Boolean(q || country || city || from || to);
  const lead: ShowPostLead = picked ? (picked.title ? (leadChoice ?? defaultLead(picked)) : "act") : "act";
  const preview = picked ? imageUrl(picked.id, debouncedFrame, lead) : "";
  const download = picked ? imageUrl(picked.id, frame, lead, true) : "";
  const failed = Boolean(preview) && failedSrc === preview;
  const loading = Boolean(preview) && loadedSrc !== preview && !failed;
  const source = picked ? (picked.poster ? "poster" : picked.performer.photo_url ? "photo" : "none") : "none";

  function pick(s: ShowPost) {
    setId(s.id);
    setFrame(DEFAULT_POSTER_FRAME);
    setDebouncedFrame(DEFAULT_POSTER_FRAME);
    setLeadChoice(null);
    setCopied(0);
    setCopyFailed(false);
    window.history.replaceState(window.history.state, "", `/admin/social?tab=show&show=${encodeURIComponent(s.id)}`);
  }

  function clearFilters() {
    setQ("");
    setCountry("");
    setCity("");
    setFrom("");
    setTo("");
  }

  async function copyLink() {
    if (!picked) return;
    try {
      await navigator.clipboard.writeText(new URL(imageUrl(picked.id, frame, lead), window.location.origin).toString());
      setCopyFailed(false);
      setCopied((n) => n + 1);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <section aria-labelledby="pick-show" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="pick-show" className="text-heading font-extrabold">
          1. Pick a show
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="show-q" className={labelCls}>
            Search
          </label>
          <input
            id="show-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Comedian or club (English or Arabic), show or tour"
            autoComplete="off"
            className={`${inputCls} min-h-11`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="show-country" className={labelCls}>
              Country
            </label>
            <select
              id="show-country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setCity("");
              }}
              className={`${inputCls} min-h-11`}
            >
              <option value="">All countries</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {flagOf(c.code)} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="show-city" className={labelCls}>
              City
            </label>
            <select id="show-city" value={city} onChange={(e) => setCity(e.target.value)} className={`${inputCls} min-h-11`}>
              <option value="">All cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="show-from" className={labelCls}>
              From
            </label>
            <input id="show-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} min-h-11`} />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="show-to" className={labelCls}>
              To
            </label>
            <input id="show-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputCls} min-h-11`} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-11 items-center gap-2 text-[15px] font-bold">
            <input type="checkbox" checked={past} onChange={(e) => setPast(e.target.checked)} className="h-5 w-5 accent-radar-purple" />
            Include past shows
          </label>
          {filtered && (
            <button type="button" onClick={clearFilters} className="text-sm font-extrabold underline">
              Clear filters
            </button>
          )}
        </div>

        {shows.length === 0 ? (
          <p className="text-radar-purple/80">No published shows with one performer yet.</p>
        ) : matches.length === 0 ? (
          <p className="text-radar-purple/80">{past || filtered ? "No shows match these filters." : "No upcoming shows. Tick “Include past shows” to see older ones."}</p>
        ) : (
          <ul aria-label="Shows" className="-mx-2 flex max-h-[420px] flex-col overflow-y-auto xl:max-h-[640px]">
            {matches.map((s) => {
              const on = s.id === id;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => pick(s)}
                    aria-pressed={on}
                    className={`flex min-h-12 w-full flex-col gap-0.5 rounded-button px-2 py-2 text-left ${on ? "bg-spotlight-yellow" : "hover:bg-lavender"}`}
                  >
                    <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-radar-purple/80">
                      {formatShowDate(new Date(s.startsAt))}
                      {s.tourName && <span className="rounded-full bg-radar-purple px-2 py-0.5 text-xs font-extrabold text-white">Tour</span>}
                    </span>
                    <span className="font-extrabold break-words">{s.performer.name}</span>
                    {s.lineup.length > 0 && (
                      <span className="text-sm break-words text-radar-purple/80">With {s.lineup.map((c) => c.name).join(", ")}</span>
                    )}
                    <span className="break-words">{s.title}</span>
                    <span className="text-sm break-words text-radar-purple/75">
                      {[s.venue, s.city].filter(Boolean).join(", ")} {s.countryCode && <span aria-label={s.country}>{flagOf(s.countryCode)}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="make-show" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="make-show" className="text-heading font-extrabold">
          2. Show image
        </h2>
        {!picked ? (
          <p className="text-radar-purple/80">Pick a show to see the image.</p>
        ) : (
          <>
            <div className="relative mx-auto aspect-[1080/1350] w-full max-w-[400px] overflow-hidden rounded-button bg-radar-purple">
              {/* eslint-disable-next-line @next/next/no-img-element -- the generated PNG */}
              <img
                key={preview}
                src={preview}
                alt={`Show image for ${picked.performer.name}, ${picked.title}`}
                width={1080}
                height={1350}
                onLoad={() => setLoadedSrc(preview)}
                onError={() => setFailedSrc(preview)}
                className="h-full w-full"
              />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-radar-purple/70 text-sm font-bold text-white" aria-live="polite">
                  Making the image&hellip;
                </div>
              )}
            </div>
            {failed && <ErrorNote>The image could not be made. Please try again.</ErrorNote>}
            {source === "photo" && <p className="text-sm text-radar-purple/75">This show has no poster, so the {picked.performer.kind === "group" ? "group" : "comedian"}&rsquo;s photo is used.</p>}
            {source === "none" && <p className="text-sm text-radar-purple/75">This show has no poster and the {picked.performer.kind === "group" ? "group" : "comedian"} has no photo, so the frame is plain purple.</p>}
            {picked.title && <LeadToggle show={picked} lead={lead} onChange={setLeadChoice} />}
            {source !== "none" && <PosterControls frame={frame} onChange={setFrame} />}

            <div className="flex flex-wrap items-center gap-2">
              <a href={download} className={yellowBtn}>
                <DownloadIcon />
                Download PNG
              </a>
              <button type="button" onClick={copyLink} className={outlineBtn}>
                <CopyIcon />
                Copy image link
              </button>
            </div>
            {copied > 0 && <SuccessNote key={copied}>Link copied. It opens only for you (super admin, signed in).</SuccessNote>}
            {copyFailed && <ErrorNote>Could not copy. Open the image and copy the address instead.</ErrorNote>}
          </>
        )}
      </section>
      {picked && <CaptionBox key={picked.id} show={picked} lead={lead} />}
    </div>
  );
}

const SLIDERS: { key: keyof PosterFrame; label: string; min: number; max: number; step: number; show: (v: number) => string }[] = [
  { key: "zoom", label: "Zoom", min: 1, max: 3, step: 0.05, show: (v) => `${v.toFixed(2)}×` },
  { key: "x", label: "Left ↔ right", min: 0, max: 100, step: 1, show: (v) => `${v}%` },
  { key: "y", label: "Up ↕ down", min: 0, max: 100, step: 1, show: (v) => `${v}%` },
];

/** Sliders to zoom into the poster and choose which part shows in the frame. */
export function PosterControls({
  frame,
  onChange,
  noun = "Poster",
  standard = DEFAULT_POSTER_FRAME,
}: {
  frame: PosterFrame;
  onChange: (f: PosterFrame) => void;
  noun?: "Poster" | "Photo";
  standard?: PosterFrame;
}) {
  const changed = SLIDERS.some((s) => frame[s.key] !== standard[s.key]);
  return (
    <fieldset className="flex flex-col gap-3 rounded-button bg-lavender p-3">
      <legend className="sr-only">{noun} in the frame</legend>
      <p className="text-[15px] font-extrabold">{noun} in the frame</p>
      {SLIDERS.map((s) => (
        <div key={s.key} className="flex flex-col gap-1">
          <label htmlFor={`poster-${s.key}`} className="flex items-center justify-between text-sm font-bold">
            {s.label}
            <span className="font-extrabold">{s.show(frame[s.key])}</span>
          </label>
          <input
            id={`poster-${s.key}`}
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={frame[s.key]}
            onChange={(e) => onChange({ ...frame, [s.key]: Number(e.target.value) })}
            className="min-h-11 w-full accent-radar-purple"
          />
        </div>
      ))}
      <p className="text-xs text-radar-purple/70">The {noun.toLowerCase()} fills the frame. Zoom in, then move it left, right, up or down. The preview updates by itself.</p>
      {changed && (
        <button type="button" onClick={() => onChange(standard)} className="self-start text-sm font-extrabold underline">
          Back to the standard framing
        </button>
      )}
    </fieldset>
  );
}

/**
 * "Big name" toggle (Dina, 2026-12-08): the show name or the performer goes big on the image
 * and leads the caption. Starts on the show name for a show organiser's show.
 */
function LeadToggle({ show, lead, onChange }: { show: ShowPost; lead: ShowPostLead; onChange: (v: ShowPostLead) => void }) {
  const options: { value: ShowPostLead; label: string }[] = [
    { value: "show", label: "Show name" },
    { value: "act", label: show.performer.name },
  ];
  return (
    <div className="flex flex-col gap-2">
      <p id="lead-label" className={labelCls}>
        Big name on the image
      </p>
      <div role="radiogroup" aria-labelledby="lead-label" className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={lead === o.value}
            onClick={() => onChange(o.value)}
            className={`inline-flex min-h-11 max-w-full items-center truncate rounded-button px-3 text-[15px] font-extrabold ${lead === o.value ? "bg-radar-purple text-white" : "border-2 border-radar-purple/25 hover:bg-lavender"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-radar-purple/75">{isClubShow(show) ? "The caption always starts with the show name. The club is in the Follow line." : "Also changes the first line of the caption."}</p>
    </div>
  );
}

/** Instagram caption: pick a template, edit the words, copy. */
function CaptionBox({ show, lead }: { show: ShowPost; lead: ShowPostLead }) {
  const [template, setTemplate] = useState<ShowPostTemplate>("new");
  const auto = showPostCaption(show, template, lead);
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const text = edited && edited.base === auto ? edited.text : auto;
  const [copied, setCopied] = useState(0);
  const [failed, setFailed] = useState(false);
  const count = [...text].length;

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
    <section aria-labelledby="show-caption" className={`${card} flex min-w-0 flex-col gap-4 lg:col-span-2 xl:col-span-1`}>
      <h2 id="show-caption" className="text-heading font-extrabold">
        3. Instagram caption
      </h2>
      <div role="radiogroup" aria-label="Caption template" className="flex flex-wrap gap-2">
        {SHOW_POST_TEMPLATES.map((t) => (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={template === t.value}
            onClick={() => setTemplate(t.value)}
            className={`inline-flex min-h-11 items-center rounded-button px-3 text-[15px] font-extrabold ${template === t.value ? "bg-radar-purple text-white" : "border-2 border-radar-purple/25 hover:bg-lavender"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="show-caption-text" className={labelCls}>
          Caption
        </label>
        <textarea
          id="show-caption-text"
          value={text}
          onChange={(e) => setEdited({ base: auto, text: e.target.value })}
          rows={14}
          maxLength={CAPTION_MAX}
          aria-describedby="show-caption-count"
          className="w-full rounded-button border-2 border-radar-purple/25 bg-white px-4 py-3 text-base text-radar-purple focus:border-radar-purple"
        />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-xs text-radar-purple/70">
            {instagramHandle(show.performer.instagram_url)
              ? "You can change the words here before copying. Picking another template starts it again."
              : `This ${show.performer.kind === "group" ? "group" : "comedian"} has no Instagram link, so ${isClubShow(show) ? "the Follow line shows its name" : "the Follow line is left out"}. Add it on their profile to include it.`}
          </p>
          {show.lineup.some((c) => !instagramHandle(c.instagram_url)) && (
            <p className="text-xs text-radar-purple/70">
              No Instagram link for {show.lineup.filter((c) => !instagramHandle(c.instagram_url)).map((c) => c.name).join(", ")}, so the Lineup line shows their name.
            </p>
          )}
          <p id="show-caption-count" className="shrink-0 text-xs font-bold text-radar-purple/70">
            {count.toLocaleString("en-US")} / {CAPTION_MAX.toLocaleString("en-US")}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy} className={yellowBtn}>
          <CopyIcon />
          Copy caption
        </button>
        {edited && edited.base === auto && edited.text !== auto && (
          <button type="button" onClick={() => setEdited(null)} className="text-sm font-extrabold underline">
            Back to the template
          </button>
        )}
      </div>
      {copied > 0 && <SuccessNote key={copied}>Caption copied.</SuccessNote>}
      {failed && <ErrorNote>Could not copy. Select the text and copy it instead.</ErrorNote>}
    </section>
  );
}
