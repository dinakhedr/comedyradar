"use client";

import { useEffect, useState } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { CopyIcon, DownloadIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import {
  cleanMilestoneNumber,
  MILESTONE_NUMBER_MAX,
  MILESTONE_TYPES,
  milestoneCaption,
  type MilestoneCounts,
  type MilestoneType,
} from "@/lib/social/milestone";

const CAPTION_MAX = 2200;

function imageUrl(type: MilestoneType, n: string, cities: string, download = false) {
  const u = new URLSearchParams({ type, n });
  if (type === "venues" && cities) u.set("cities", cities);
  if (download) u.set("download", "1");
  return `/api/admin/social/milestone?${u.toString()}`;
}

const countFor = (type: MilestoneType, c: MilestoneCounts) => String(c[type]);

/**
 * Milestones tab of Social images: pick a type, the number starts from the
 * website's count and can be changed (e.g. "100+"), then download the
 * 1080 × 1350 card and copy the caption.
 */
export function SocialMilestone({ counts, initialType }: { counts: MilestoneCounts; initialType: MilestoneType }) {
  const [type, setType] = useState<MilestoneType>(initialType);
  const [numbers, setNumbers] = useState<Record<MilestoneType, string>>({
    comedians: countFor("comedians", counts),
    groups: countFor("groups", counts),
    shows: countFor("shows", counts),
    venues: countFor("venues", counts),
  });
  const [cities, setCities] = useState(String(counts.cities));
  const [debounced, setDebounced] = useState({ type, n: numbers[type], cities });
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");

  const n = numbers[type];
  useEffect(() => {
    const t = setTimeout(() => setDebounced({ type, n, cities }), 400);
    return () => clearTimeout(t);
  }, [type, n, cities]);

  const clean = cleanMilestoneNumber(n);
  const cleanCities = cleanMilestoneNumber(cities);
  const dClean = cleanMilestoneNumber(debounced.n);
  const preview = dClean ? imageUrl(debounced.type, dClean, cleanMilestoneNumber(debounced.cities)) : "";
  const download = clean ? imageUrl(type, clean, cleanCities, true) : "";
  const failed = Boolean(preview) && failedSrc === preview;
  const loading = Boolean(preview) && loadedSrc !== preview && !failed;
  const site = countFor(type, counts);
  const label = MILESTONE_TYPES.find((t) => t.value === type)!.label;

  function pick(t: MilestoneType) {
    setType(t);
    // Keep the address in step so a refresh or a shared link opens this type.
    window.history.replaceState(null, "", `/admin/social?tab=milestone&type=${t}`);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="milestone-details" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="milestone-details" className="text-heading font-extrabold">
          1. Milestone
        </h2>
        <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-2">
          {MILESTONE_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={type === t.value}
              onClick={() => pick(t.value)}
              className={`flex min-h-11 flex-col items-start justify-center rounded-button px-3 py-2 text-left ${type === t.value ? "bg-radar-purple text-white" : "border-2 border-radar-purple/25 hover:bg-lavender"}`}
            >
              <span className="text-[15px] font-extrabold">{t.label}</span>
              <span className={`text-xs ${type === t.value ? "text-white/80" : "text-radar-purple/70"}`}>
                {t.design} · {countFor(t.value, counts)} on the site
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="milestone-number" className={labelCls}>
            Number on the card
          </label>
          <input
            id="milestone-number"
            value={n}
            onChange={(e) => setNumbers((prev) => ({ ...prev, [type]: e.target.value }))}
            maxLength={MILESTONE_NUMBER_MAX + 2}
            inputMode="text"
            autoComplete="off"
            aria-describedby="milestone-number-help"
            className={`${inputCls} min-h-11 font-extrabold`}
          />
          <p id="milestone-number-help" className="text-xs text-radar-purple/70">
            The website has {site} {label.toLowerCase()} now. You can type a round number instead, like 100+ or 1,000. Numbers, a comma, K and a + at the end work.
          </p>
          {n !== site && (
            <button type="button" onClick={() => setNumbers((prev) => ({ ...prev, [type]: site }))} className="self-start text-sm font-extrabold underline">
              Back to the website&apos;s number ({site})
            </button>
          )}
          {!clean && <ErrorNote>Type a number to make the card.</ErrorNote>}
        </div>
        {type === "venues" && (
          <div className="flex flex-col gap-1">
            <label htmlFor="milestone-cities" className={labelCls}>
              Number of cities
            </label>
            <input
              id="milestone-cities"
              value={cities}
              onChange={(e) => setCities(e.target.value)}
              maxLength={MILESTONE_NUMBER_MAX + 2}
              autoComplete="off"
              className={`${inputCls} min-h-11 font-extrabold`}
            />
            <p className="text-xs text-radar-purple/70">
              The venues are in {counts.cities} cities now. Leave it empty to hide the cities line.
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="milestone-image" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="milestone-image" className="text-heading font-extrabold">
          2. Instagram post (1080 × 1350)
        </h2>
        {!preview ? (
          <p className="text-radar-purple/80">Type a number to see the card.</p>
        ) : (
          <>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[400px] overflow-hidden rounded-[14px] bg-laugh-pink shadow-[0_12px_28px_rgba(0,0,0,0.25)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- the generated PNG */}
              <img
                key={preview}
                src={preview}
                alt={`${label} milestone card`}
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
            {download && (
              <div className="flex flex-wrap items-center gap-2">
                <a href={download} className={yellowBtn}>
                  <DownloadIcon />
                  Download PNG
                </a>
              </div>
            )}
          </>
        )}
      </section>

      <CaptionBox type={type} n={clean || n} cities={cleanCities} />
    </div>
  );
}

/** The caption for the picked type, with the typed number. Editable, then copy. */
function CaptionBox({ type, n, cities }: { type: MilestoneType; n: string; cities: string }) {
  const auto = milestoneCaption(type, n, type === "venues" ? cities : "");
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const text = edited && edited.base === auto ? edited.text : auto;
  const [copied, setCopied] = useState(0);
  const [failed, setFailed] = useState(false);
  const count = [...text].length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setCopied((c) => c + 1);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section aria-labelledby="milestone-caption" className={`${card} flex min-w-0 flex-col gap-4 lg:col-span-2 xl:col-span-1`}>
      <h2 id="milestone-caption" className="text-heading font-extrabold">
        3. Instagram caption
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor="milestone-caption-text" className={labelCls}>
          Caption
        </label>
        <textarea
          id="milestone-caption-text"
          value={text}
          onChange={(e) => setEdited({ base: auto, text: e.target.value })}
          rows={12}
          maxLength={CAPTION_MAX}
          aria-describedby="milestone-caption-count"
          className="w-full rounded-button border-2 border-radar-purple/25 bg-white px-4 py-3 text-base text-radar-purple focus:border-radar-purple"
        />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-xs text-radar-purple/70">You can change the words here before copying. Changing the type or the number starts it again.</p>
          <p id="milestone-caption-count" className="shrink-0 text-xs font-bold text-radar-purple/70">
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
