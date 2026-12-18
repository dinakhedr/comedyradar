import Link from "next/link";

import { Fragment } from "react";
import { VerifiedMark } from "./verified/verified-seal";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { cardBadge, isPastShow, lineupRest, pastBadge, performerHref, showCountry, showHref, type BadgeInfo } from "@/lib/show-display";
import { CountryFlag } from "./country-flag";
import { CardPill } from "./badge";
import { InfoIcon } from "./icons";
import { PosterImage } from "./placeholder-image";
import { TicketButton } from "./ticket-button";
import { langOf } from "@/lib/seo";

/**
 * Coming up card: a grid card on desktop, a compact row on mobile. No prices.
 * Date (Dina, 2026-11-28, option A "date strip"): a yellow strip under the poster
 * with day + month and the time on one line; pink "TONIGHT" for today's shows.
 * Title and venue stay on one line so cards keep the same height.
 * A show that has started is a past show (Dina, 2026-12-09, option A): grey poster,
 * purple-grey date strip, black ENDED tag, no ticket button ("More details" stays).
 * Country (Dina, 2026-12-15, every country listed): computer = flag + country on the right
 * of the date strip (option C); phone = flag before "City, Country" (option D).
 */
export function ShowCard({ show, now, badge: override }: { show: ShowRow; now: Date; badge?: BadgeInfo | null }) {
  const past = isPastShow(show, now);
  const badge = past ? pastBadge(show) : override !== undefined ? override : cardBadge(show);
  const date = showCardDate(new Date(show.starts_at), now);
  const country = showCountry(show);
  const dateProps = { day: date.day, month: date.month, time: date.time, tonight: !past && date.tonight, year: date.year, past, country };
  const performer = performerHref(show);
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");
  // Whole lineup on one line, main act first (Dina, 2026-12-01, option A), only when
  // "Show all comedians equally" is ticked (2026-12-02); cut with "…" when long.
  const rest = lineupRest(show);
  // A show organiser's show (Dina, 2026-12-08) names only its comedians: they are the draw.
  const lead = show.headliner_is_organiser && rest.length > 0 ? null : show.headliner_name;
  const names = lead ? [lead, ...rest].join(", ") : rest.join(", ") || undefined;

  return (
    <article
      className={`relative flex items-center gap-3 rounded-2xl p-3 md:flex-col md:items-stretch md:gap-0 md:overflow-hidden md:rounded-card md:p-0 ${
        past ? "bg-plum-deep" : "bg-radar-plum"
      }`}
    >
      <div className="relative shrink-0">
        {/* Phones: the tall poster (3:4), shown whole (Dina, 2026-12-17). Computer: the wide one. */}
        <div className="md:hidden">
          <PosterImage
            src={show.poster_tall_url ?? show.poster_url}
            alt=""
            iconSize={32}
            tall
            className={`h-[96px] w-[72px] rounded-xl ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        <div className="hidden md:block">
          <PosterImage
            src={show.poster_url}
            alt=""
            iconSize={40}
            className={`aspect-[1376/768] w-full ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        {past && (
          <span className="absolute top-2.5 right-2.5 hidden rounded-full bg-stage-black px-2.5 py-1 text-xs leading-none font-extrabold tracking-[0.8px] text-white md:block">
            ENDED
          </span>
        )}
        {badge && (
          <>
            <span className="absolute bottom-1 left-1 max-w-[64px] md:hidden">
              <CardPill tone={badge.tone} icon={badge.icon} tiny>
                {badge.label}
              </CardPill>
            </span>
            <span className="absolute top-2.5 left-2.5 hidden max-w-[calc(100%-20px)] md:block">
              <CardPill tone={badge.tone} icon={badge.icon}>
                {badge.label}
              </CardPill>
            </span>
          </>
        )}
      </div>
      <DateStrip {...dateProps} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1.5 md:px-[18px] md:pt-4 md:pb-[18px]">
        <DateStrip {...dateProps} small />
        <h3 className="truncate text-base font-extrabold md:text-[19px] md:leading-snug" title={show.title}>
          <Link href={showHref(show)} className="hover:underline">
            <bdi lang={langOf(show.title)}>{show.title}</bdi>
          </Link>
        </h3>
        <p className="truncate text-[13px] text-lavender-text md:text-[15px] md:font-bold md:text-white" title={rest.length ? names : undefined}>
          {lead && (
            <>
              {performer ? (
                <Link href={performer} className="hover:underline">
                  {lead}
                </Link>
              ) : (
                lead
              )}
              <VerifiedMark kind={show.headliner_type} slug={show.headliner_slug} name={lead} size={15} className="ml-1" />
            </>
          )}
          {rest.map((n, i) => (
            <Fragment key={`${n}-${i}`}>
              {lead || i > 0 ? ", " : ""}
              {n}
              <VerifiedMark name={n} size={15} className="ml-1" />
            </Fragment>
          ))}
          <span className="md:hidden">
            {names ? " · " : ""}
            {country && <CountryFlag code={country.code} className="mr-1 h-[11px] w-[15px] align-[-1px]" />}
            {country ? `${show.city_name}, ${country.label}` : show.city_name}
          </span>
        </p>
        <p className="hidden truncate text-small text-lavender-text md:block" title={place}>
          {/* Venue name links to its page so search engines can follow it (SEO task, 2026-12-18). */}
          {show.venue_name && show.venue_slug ? (
            <>
              <Link href={`/venues/${show.venue_slug}`} className="hover:underline">
                {show.venue_name}
              </Link>
              <VerifiedMark kind="venue" slug={show.venue_slug} size={14} className="ml-1" />
              {`, ${show.city_name}`}
            </>
          ) : (
            place
          )}
        </p>
        <div className="hidden items-center gap-4 pt-3 md:mt-auto md:flex md:flex-wrap">
          {!past && <TicketButton show={show} outline />}
          <Link
            href={showHref(show)}
            aria-label={`More details about ${show.title}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white"
          >
            <InfoIcon size={18} />
            More details
          </Link>
        </div>
      </div>
      <div className="shrink-0 md:hidden">
        {past ? <EndedTag /> : <TicketButton show={show} shortLabels outline />}
      </div>
    </article>
  );
}

/** Black "ENDED" tag of a past show (phone cards, day panel). */
export function EndedTag() {
  return (
    <span className="inline-flex items-center rounded-full bg-stage-black px-2.5 py-1.5 text-xs leading-none font-extrabold tracking-[0.8px] text-white">
      ENDED
    </span>
  );
}

/**
 * The date and time on one line: "5 DEC | 6:00 PM" (or "TONIGHT | 9:30 PM" in pink).
 * Desktop: a full-width strip under the poster. Phone (`small`): a chip above the title.
 * Past shows: purple-grey, with the year when it is not this year.
 */
function DateStrip({
  day,
  month,
  time,
  tonight,
  year,
  past,
  country,
  small = false,
}: {
  day: number;
  month: string;
  time: string;
  tonight: boolean;
  year: number | null;
  past: boolean;
  country: { code: string; label: string } | null;
  small?: boolean;
}) {
  const colors = past ? "bg-plum-line text-lavender" : tonight ? "bg-laugh-pink text-white" : "bg-spotlight-yellow text-radar-purple";
  const label = tonight ? "TONIGHT" : `${day} ${month}${year ? ` ${year}` : ""}`;
  if (small) {
    return (
      <p
        className={`mb-0.5 inline-flex items-center gap-1.5 self-start rounded-[7px] whitespace-nowrap px-2 py-[3px] text-xs leading-none font-extrabold md:hidden ${colors}`}
      >
        <span className="pt-0.5 font-display text-sm leading-none">{label}</span>
        <span aria-hidden="true">·</span>
        <span>{time}</span>
      </p>
    );
  }
  // Same look as the homepage day cards (Dina, 2026-12-17): Nunito 14px, "17 DEC | 8:00 PM".
  return (
    <p className={`hidden h-[34px] items-center gap-2.5 whitespace-nowrap px-3.5 text-sm leading-none font-extrabold tracking-[0.06em] md:flex ${colors}`}>
      {tonight && <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-white" />}
      <span className="shrink-0">{label}</span>
      <span aria-hidden="true" className="h-4 w-[1.5px] shrink-0 bg-current opacity-50" />
      <span className="shrink-0">{time}</span>
      {country && (
        <span className="ml-auto flex min-w-0 items-center gap-1.5 text-[13px]">
          <CountryFlag code={country.code} className="h-[15px] w-5 shrink-0" />
          <span className="truncate">{country.label.toUpperCase()}</span>
        </span>
      )}
    </p>
  );
}
