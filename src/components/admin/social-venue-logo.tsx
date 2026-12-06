"use client";

import { useEffect, useMemo, useState } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { DownloadIcon } from "@/components/icons";
import { ErrorNote } from "@/components/status-note";
import { byCountryName } from "@/lib/countries";
import type { City } from "@/lib/data/types";
import { autoNameSize, cleanLogoText, NAME_SIZE_MAX, NAME_SIZE_MIN, VENUE_CITY_MAX, VENUE_NAME_MAX } from "@/lib/social/venue-logo";

function imageUrl(name: string, city: string, size: number | null, download = false) {
  const u = new URLSearchParams({ name });
  if (city) u.set("city", city);
  if (size != null) u.set("size", String(size));
  if (download) u.set("download", "1");
  return `/api/admin/social/venue-logo?${u.toString()}`;
}

/**
 * Venue logo tab of Social images: type the venue name, pick its city, make
 * the name smaller or bigger, and download the square ticket PNG (to upload
 * as the venue's logo in Venues).
 */
export function SocialVenueLogo({ cities }: { cities: City[] }) {
  const [name, setName] = useState("");
  const [cityId, setCityId] = useState("");
  // null = the automatic size (it follows the name); a number once the slider moves.
  const [size, setSize] = useState<number | null>(null);
  const [debounced, setDebounced] = useState({ name: "", size: null as number | null });
  const [loadedSrc, setLoadedSrc] = useState("");
  const [failedSrc, setFailedSrc] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced({ name, size }), 400);
    return () => clearTimeout(t);
  }, [name, size]);

  // Egypt first, then the other countries A to Z, cities A to Z inside each.
  const byCountry = useMemo(() => {
    const m = new Map<string, { code: string; name: string; list: City[] }>();
    for (const c of cities) {
      const g = m.get(c.country_code) ?? { code: c.country_code, name: c.country_name, list: [] };
      g.list.push(c);
      m.set(c.country_code, g);
    }
    return [...m.values()].sort(byCountryName).map((g) => ({ ...g, list: [...g.list].sort((a, b) => a.name.localeCompare(b.name)) }));
  }, [cities]);

  const city = cities.find((c) => c.id === cityId)?.name ?? "";
  const clean = cleanLogoText(name, VENUE_NAME_MAX);
  const cleanDebounced = cleanLogoText(debounced.name, VENUE_NAME_MAX);
  const auto = autoNameSize(clean);
  const shownSize = size ?? auto;

  const preview = cleanDebounced ? imageUrl(cleanDebounced, cleanLogoText(city, VENUE_CITY_MAX), debounced.size) : "";
  const download = clean ? imageUrl(clean, cleanLogoText(city, VENUE_CITY_MAX), size, true) : "";
  const failed = Boolean(preview) && failedSrc === preview;
  const loading = Boolean(preview) && loadedSrc !== preview && !failed;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="venue-logo-details" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="venue-logo-details" className="text-heading font-extrabold">
          1. Venue details
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="venue-logo-name" className={labelCls}>
            Venue name
          </label>
          <input
            id="venue-logo-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={VENUE_NAME_MAX}
            placeholder="e.g. Al Anfoushy Theater"
            autoComplete="off"
            className={`${inputCls} min-h-11`}
          />
          <p className="text-xs text-radar-purple/70">English names are shown in capitals. Arabic names work too.</p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="venue-logo-city" className={labelCls}>
            City
          </label>
          <select id="venue-logo-city" value={cityId} onChange={(e) => setCityId(e.target.value)} className={`${inputCls} min-h-11`}>
            <option value="">No city</option>
            {byCountry.map((g) => (
              <optgroup key={g.code} label={g.name}>
                {g.list.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <fieldset className="flex flex-col gap-2 rounded-button bg-lavender p-3">
          <legend className="sr-only">Name size</legend>
          <label htmlFor="venue-logo-size" className="flex items-center justify-between text-[15px] font-extrabold">
            Name size
            <span>
              {shownSize}px{size == null ? " (auto)" : ""}
            </span>
          </label>
          <input
            id="venue-logo-size"
            type="range"
            min={NAME_SIZE_MIN}
            max={NAME_SIZE_MAX}
            step={2}
            value={shownSize}
            onChange={(e) => setSize(Number(e.target.value))}
            disabled={!clean}
            className="min-h-11 w-full accent-radar-purple"
          />
          <p className="text-xs text-radar-purple/70">
            The size is picked for you so the whole name fits. Move it to make a long name smaller or a short one bigger. The words move to the next line by themselves.
          </p>
          {size != null && (
            <button type="button" onClick={() => setSize(null)} className="self-start text-sm font-extrabold underline">
              Back to the auto size
            </button>
          )}
        </fieldset>
      </section>

      <section aria-labelledby="venue-logo-image" className={`${card} flex min-w-0 flex-col gap-4`}>
        <h2 id="venue-logo-image" className="text-heading font-extrabold">
          2. Venue logo (1080 × 1080)
        </h2>
        {!preview ? (
          <p className="text-radar-purple/80">Type the venue name to see the logo.</p>
        ) : (
          <>
            <div className="relative mx-auto aspect-square w-full max-w-[400px] overflow-hidden rounded-[22px] bg-laugh-pink shadow-[0_12px_28px_rgba(0,0,0,0.25)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- the generated PNG */}
              <img
                key={preview}
                src={preview}
                alt={`Logo for ${cleanDebounced}`}
                width={1080}
                height={1080}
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
            <div className="flex flex-wrap items-center gap-2">
              <a href={download} className={yellowBtn}>
                <DownloadIcon />
                Download PNG
              </a>
            </div>
            <p className="text-sm text-radar-purple/75">Then upload it as the logo on the venue in Venues. The rounded corners and shadow are added by the website.</p>
          </>
        )}
      </section>
    </div>
  );
}
