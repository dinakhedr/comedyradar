"use client";

import Link from "next/link";
import { useState } from "react";
import { CountryFlag } from "@/components/country-flag";
import { HeartIcon } from "@/components/icons";
import { CoverImage } from "@/components/placeholder-image";
import { ErrorNote } from "@/components/status-note";
import { favKey, setFavourite, useFavourites, type FavouriteKind } from "@/lib/favourites-client";

export type FavouriteItem = {
  kind: FavouriteKind;
  id: string;
  name: string;
  /** Public page, e.g. /comedians/<slug>. */
  href: string;
  photo_url: string | null;
  country_code: string | null;
  /** "Egypt", or for a venue "Zamalek, Cairo · Egypt". */
  place: string | null;
  /** Soonest upcoming show (ISO time), for sorting. */
  next: string | null;
  /** Yellow label, e.g. "Sat 27 Dec · 8:00 PM · Cairo" or "3 shows coming up". */
  next_label: string | null;
  /** Outline label when there is nothing coming up, e.g. "NO DATES YET" or "ON TOUR". */
  quiet_label: string;
};

const BROWSE: Record<FavouriteKind, { href: string; label: string }> = {
  comedian: { href: "/comedians", label: "Browse comedians" },
  group: { href: "/groups", label: "Browse groups" },
  venue: { href: "/venues", label: "Browse venues" },
};

/**
 * My favourites cards (Dina, 2026-12-20; groups and venues 2026-12-21). The pink heart removes
 * an item straight away; the card then says "Removed" with an Undo button in case it was a mistake.
 */
export function FavouritesList({ kind, items }: { kind: FavouriteKind; items: FavouriteItem[] }) {
  const { status, ids } = useFavourites();
  const [error, setError] = useState("");
  if (items.length === 0) {
    return (
      <Link
        href={BROWSE[kind].href}
        className="inline-flex min-h-11 items-center self-start rounded-button bg-spotlight-yellow px-5 font-extrabold text-radar-purple hover:bg-radar-purple hover:text-spotlight-yellow"
      >
        {BROWSE[kind].label}
      </Link>
    );
  }

  async function change(item: FavouriteItem, on: boolean) {
    setError("");
    if (!(await setFavourite(item.kind, item.id, on))) setError("Sorry, that didn't save. Please try again.");
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 md:gap-4">
        {items.map((c) => {
          // Until the list loads in the browser, every card here is saved (the page just read it).
          const saved = status !== "ready" || ids.has(favKey(c.kind, c.id));
          // People and groups get a round photo; venue logos stay square.
          const shape = c.kind === "venue" ? "rounded-xl" : "rounded-full";
          return (
            <li key={c.id} className="relative flex items-center gap-3.5 rounded-2xl bg-lavender p-3.5 md:gap-4 md:p-4">
              <span
                className={`block h-16 w-16 shrink-0 overflow-hidden border-[3px] border-spotlight-yellow md:h-20 md:w-20 ${shape} ${saved ? "" : "opacity-50"}`}
              >
                <CoverImage src={c.photo_url} alt="" iconSize={28} tone="deep" className="h-full w-full" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1 pr-10">
                <Link href={c.href} className="truncate text-[17px] font-extrabold hover:text-laugh-pink-deep md:text-lg">
                  {c.name}
                </Link>
                {saved ? (
                  <>
                    {c.place && (
                      <span className="flex items-center gap-1.5 text-sm font-bold text-radar-plum">
                        {c.country_code && <CountryFlag code={c.country_code} className="w-[18px] shrink-0" />}
                        <span className="truncate">{c.place}</span>
                      </span>
                    )}
                    {c.next_label ? (
                      <span className="self-start rounded-md bg-spotlight-yellow px-2 py-0.5 text-xs font-black tracking-wide text-radar-purple uppercase">
                        {c.next_label}
                      </span>
                    ) : (
                      <span className="self-start rounded-md border border-radar-purple/25 px-2 py-0.5 text-xs font-black tracking-wide text-radar-plum uppercase">
                        {c.quiet_label}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-radar-plum">
                    Removed.
                    <button type="button" onClick={() => change(c, true)} className="min-h-11 font-extrabold text-laugh-pink-deep underline">
                      Undo
                    </button>
                  </span>
                )}
              </div>
              {saved && (
                <button
                  type="button"
                  onClick={() => change(c, false)}
                  disabled={status !== "ready"}
                  aria-label={`Remove ${c.name} from favourites`}
                  title="Remove from favourites"
                  className="absolute top-1.5 right-1.5 flex h-11 w-11 items-center justify-center rounded-full text-laugh-pink hover:bg-white"
                >
                  <HeartIcon size={24} filled />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <ErrorNote>{error}</ErrorNote>}
    </>
  );
}
