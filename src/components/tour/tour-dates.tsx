"use client";

import Link from "next/link";
import { useState } from "react";
import { trackTicketsClick } from "@/lib/analytics";
import type { TourDate } from "@/lib/data/tour";
import { withReferral } from "@/lib/ticket-links";
import { countryCounts, dateTile, groupByCity } from "@/lib/tour-page";
import { Badge } from "../badge";
import { InfoIcon } from "../icons";

/** Only cancelled and sold out are shown on a tour date: no signal pill here (Dina, 2026-11-27). */
function DateBadge({ date }: { date: TourDate }) {
  if (date.status === "cancelled") return <Badge tone="pink">Cancelled</Badge>;
  if (date.status === "sold_out") return <Badge tone="outline">Sold out</Badge>;
  return null;
}

function Action({ date, performer }: { date: TourDate; performer: string }) {
  const cls = "relative z-10 inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-button px-2 text-[13px] font-extrabold whitespace-nowrap md:px-3 md:text-sm lg:flex-none lg:px-4";
  // Free Entry (Dina, 2026-12-02): pink words, like the show cards.
  if (date.status === "published" && date.free_entry) return <span className="inline-flex min-h-11 flex-1 items-center text-[13px] font-extrabold text-laugh-pink md:text-sm lg:flex-none">Free Entry</span>;
  if (date.status === "published" && date.ticket_url) {
    // Yellow outline, like the homepage cards (Dina, 2026-12-03).
    return (
      <a
        href={withReferral(date.ticket_url, date.slug)}
        target="_blank"
        rel="noopener"
        data-ticket-show={date.id}
        className={`${cls} border-2 border-spotlight-yellow text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple`}
        onClick={() => trackTicketsClick({ id: date.id, title: date.title, performer, city: date.city_name, zone: date.zone, ticketUrl: date.ticket_url })}
      >
        Get tickets
      </a>
    );
  }
  // Booking by phone (Dina, 2026-12-09): "Book" opens the show page with the WhatsApp and Call buttons.
  if (date.status === "published" && date.booking_phone) {
    return (
      <Link href={`/shows/${date.slug}`} className={`${cls} border-2 border-spotlight-yellow text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple`}>
        Book
      </Link>
    );
  }
  if (date.status === "published") return <span className={`${cls} border-2 border-plum-line text-lavender-text`}>Tickets soon</span>;
  return (
    <span className="inline-flex min-h-11 flex-1 items-center lg:flex-none">
      <DateBadge date={date} />
    </span>
  );
}

/** One small card per date: date square, time and weekday, then Get tickets and More details on one row. */
function DateCard({ date, performer, showVenue }: { date: TourDate; performer: string; showVenue: boolean }) {
  const tile = dateTile(date.starts_at);
  const grey = date.status !== "published";
  const label = `More details about ${date.city_name}, ${tile.day} ${tile.month}, ${tile.time}`;
  return (
    <li className="flex flex-col gap-5 rounded-2xl bg-radar-plum p-2.5 md:gap-6 md:p-3.5">
      <div className="flex items-center gap-2.5 md:gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl md:h-[58px] md:w-[58px] ${
            grey ? "bg-lavender-text/40 text-radar-purple" : "bg-spotlight-yellow text-radar-purple"
          }`}
        >
          <span className="pt-1 font-display text-[21px] leading-none md:text-[26px]">{tile.day}</span>
          <span className="text-[10px] font-extrabold tracking-wider md:text-[11px]">{tile.month}</span>
        </div>
        <div className="min-w-0">
          <p className={`truncate text-[17px] font-extrabold md:text-[20px] ${date.status === "cancelled" ? "line-through" : ""}`}>{tile.time}</p>
          <p className="truncate text-[12.5px] text-lavender-text md:text-sm">{tile.weekday}</p>
          {showVenue && date.venue_name && <p className="truncate text-[12.5px] text-lavender-text md:text-sm">{date.venue_name}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <Action date={date} performer={performer} />
        {/* Phones and tablets: a small info button. Desktop: icon + "More details" (Dina, 2026-12-03, option E2). */}
        <Link
          href={`/shows/${date.slug}`}
          aria-label={label}
          title="More details"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button border-2 border-plum-line hover:border-white lg:hidden"
        >
          <InfoIcon size={20} />
        </Link>
        <Link
          href={`/shows/${date.slug}`}
          aria-label={label}
          className="hidden min-h-11 items-center gap-1.5 text-sm font-extrabold whitespace-nowrap underline decoration-white/45 underline-offset-[3px] hover:decoration-white lg:inline-flex"
        >
          <InfoIcon size={18} />
          More details
        </Link>
      </div>
    </li>
  );
}

/** Tour dates with country chips (spec 6.2, item 3), grouped by city with a small vertical card per date (Dina, 2026-12-03, option E2). */
export function TourDates({ dates, performer }: { dates: TourDate[]; performer: string }) {
  const [country, setCountry] = useState<string | null>(null);
  const countries = countryCounts(dates);
  const shown = country ? dates.filter((d) => d.country_code === country) : dates;
  const chip = "inline-flex min-h-11 shrink-0 items-center rounded-full border-2 px-4 text-sm";

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {countries.length > 1 && (
        <div role="group" aria-label="Filter by country" className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] md:mx-0 md:flex-wrap md:px-0">
          <button
            type="button"
            aria-pressed={country === null}
            onClick={() => setCountry(null)}
            className={`${chip} ${country === null ? "border-spotlight-yellow bg-spotlight-yellow font-extrabold text-radar-purple" : "border-plum-line font-bold hover:border-spotlight-yellow"}`}
          >
            All ({dates.length})
          </button>
          {countries.map((c) => (
            <button
              key={c.code}
              type="button"
              aria-pressed={country === c.code}
              onClick={() => setCountry(c.code)}
              className={`${chip} ${country === c.code ? "border-spotlight-yellow bg-spotlight-yellow font-extrabold text-radar-purple" : "border-plum-line font-bold hover:border-spotlight-yellow"}`}
            >
              {c.name} ({c.count})
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-6 md:gap-8">
        {groupByCity(shown).map((g) => (
          <section key={g.key} aria-label={`${g.city}, ${g.country}`} className="flex flex-col gap-2.5 md:gap-3">
            <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="pt-1 font-display text-[20px] leading-none uppercase md:text-[28px]">{g.city}</span>
              <span className="text-[13px] font-bold text-lavender-text md:text-[15px]">
                <span className="text-white">{g.country}</span>
                {g.venue && ` · ${g.venue}`}
              </span>
            </h3>
            <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
              {g.dates.map((date) => (
                <DateCard key={date.id} date={date} performer={performer} showVenue={g.venue === null} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
