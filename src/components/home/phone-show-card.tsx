import Link from "next/link";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { langOf } from "@/lib/seo";
import { cardBadge, isPastShow, lineupRest, pastBadge, performerHref, showCountry, showHref } from "@/lib/show-display";
import { CountryFlag } from "../country-flag";
import { CardPill } from "../badge";
import { TicketIcon } from "../icons";
import { PosterImage } from "../placeholder-image";
import { EndedTag } from "../show-card";
import { Fragment } from "react";
import { VerifiedMark } from "../verified/verified-seal";

// The Coming up section carries data-view="list" or "grid" (List / Grid switch); the
// group-data-[view=grid]/cu classes are the Grid look. Written out in full so Tailwind finds them.

/**
 * Homepage Coming up card on phones (Dina, 2026-12-09). Two looks, picked with the
 * List / Grid switch:
 * - List: photo, a tall date box (day, month, time; pink TONIGHT), title, comedian,
 *   city, and a ticket icon.
 * - Grid: 2 per row, poster on top, yellow date strip, title, comedian, city, ticket icon.
 * The ticket icon (and the title) opens the show page, where the ticket links are.
 * From md up the homepage shows the normal ShowCard instead.
 */
export function PhoneShowCard({ show, now }: { show: ShowRow; now: Date }) {
  const past = isPastShow(show, now);
  const badge = past ? pastBadge(show) : cardBadge(show);
  const date = showCardDate(new Date(show.starts_at), now);
  const tonight = !past && date.tonight;
  const colors = past ? "bg-plum-line text-lavender" : tonight ? "bg-laugh-pink text-white" : "bg-spotlight-yellow text-radar-purple";
  const href = showHref(show);
  const performer = performerHref(show);
  // Same names as the computer card: the whole lineup only with "Show all comedians equally".
  const rest = lineupRest(show);
  const lead = show.headliner_is_organiser && rest.length > 0 ? null : show.headliner_name;
  // Every country listed with its flag (Dina, 2026-12-15, option D): "[flag] Hama, Syria".
  const country = showCountry(show);

  return (
    <article
      className={`relative flex items-center gap-2.5 rounded-2xl p-3 ${past ? "bg-plum-deep" : "bg-radar-plum"} group-data-[view=grid]/cu:flex-col group-data-[view=grid]/cu:items-stretch group-data-[view=grid]/cu:gap-0 group-data-[view=grid]/cu:overflow-hidden group-data-[view=grid]/cu:p-0`}
    >
      <div className="relative shrink-0">
        {/* List: the tall poster (3:4), shown whole (Dina, 2026-12-17). Grid: the wide one. */}
        <div className="group-data-[view=grid]/cu:hidden">
          <PosterImage
            src={show.poster_tall_url ?? show.poster_url}
            alt=""
            iconSize={32}
            tall
            className={`h-[84px] w-[63px] rounded-xl ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        <div className="hidden group-data-[view=grid]/cu:block">
          <PosterImage
            src={show.poster_url}
            alt=""
            iconSize={32}
            className={`aspect-[1376/768] w-full ${past ? "brightness-[0.7] grayscale-[0.85]" : ""}`}
          />
        </div>
        {badge && (
          <span className={`absolute bottom-1 left-1 max-w-[52px] group-data-[view=grid]/cu:top-1.5 group-data-[view=grid]/cu:bottom-auto group-data-[view=grid]/cu:left-1.5 group-data-[view=grid]/cu:max-w-[calc(100%-12px)]`}>
            <CardPill tone={badge.tone} icon={badge.icon} tiny>
              {badge.label}
            </CardPill>
          </span>
        )}
        {past && (
          <span className={`absolute top-1.5 right-1.5 hidden group-data-[view=grid]/cu:block`}>
            <EndedTag />
          </span>
        )}
      </div>

      {/* List: tall date box after the photo. */}
      <p className={`flex h-[84px] w-[62px] shrink-0 flex-col items-center justify-center rounded-xl leading-none ${colors} group-data-[view=grid]/cu:hidden`}>
        {tonight ? (
          <span className="pt-0.5 font-display text-[11.5px]">TONIGHT</span>
        ) : (
          <>
            <span className="pt-1 font-display text-[26px]">{date.day}</span>
            <span className="mt-px font-display text-sm">{date.month}</span>
            {date.year && <span className="mt-0.5 text-[10px] font-extrabold">{date.year}</span>}
          </>
        )}
        <span className="mt-[7px] w-12 border-t-[1.5px] border-current/30 pt-1.5 text-center text-[10.5px] font-extrabold whitespace-nowrap">
          {date.time}
        </span>
      </p>

      {/* Grid: date strip under the poster. */}
      <p className={`hidden items-center gap-2 px-2.5 py-1.5 text-xs leading-none font-extrabold ${colors} group-data-[view=grid]/cu:flex`}>
        <span className="pt-0.5 font-display text-[15px]">
          {tonight ? "TONIGHT" : `${date.day} ${date.month}${date.year ? ` ${date.year}` : ""}`}
        </span>
        <span aria-hidden="true" className="h-3 w-[1.5px] bg-current/30" />
        <span>{date.time}</span>
      </p>

      <div className={`flex min-w-0 flex-1 flex-col gap-0.5 group-data-[view=grid]/cu:px-2.5 group-data-[view=grid]/cu:pt-2 group-data-[view=grid]/cu:pr-12 group-data-[view=grid]/cu:pb-2.5`}>
        <h3 className={`truncate text-base font-extrabold group-data-[view=grid]/cu:text-[14.5px]`} title={show.title}>
          <Link href={href} className="hover:underline">
            <bdi lang={langOf(show.title)}>{show.title}</bdi>
          </Link>
        </h3>
        {(lead || rest.length > 0) && (
          <p className={`truncate text-[13px] text-lavender-text group-data-[view=grid]/cu:text-xs`}>
            {lead && (
              <>
                {performer ? (
                  <Link href={performer} className="hover:underline">
                    {lead}
                  </Link>
                ) : (
                  lead
                )}
                <VerifiedMark kind={show.headliner_type} slug={show.headliner_slug} name={lead} size={13} className="ml-1" />
              </>
            )}
            {rest.map((n, i) => (
              <Fragment key={`${n}-${i}`}>
                {lead || i > 0 ? ", " : ""}
                {n}
                <VerifiedMark name={n} size={13} className="ml-1" />
              </Fragment>
            ))}
          </p>
        )}
        <p className={`truncate text-[13px] text-lavender-text group-data-[view=grid]/cu:text-xs`}>
          {country && <CountryFlag code={country.code} className="mr-1 h-[11px] w-[15px] align-[-1px]" />}
          {country ? `${show.city_name}, ${country.label}` : show.city_name}
        </p>
      </div>

      {past ? (
        <span className={`shrink-0 group-data-[view=grid]/cu:hidden`}>
          <EndedTag />
        </span>
      ) : (
        <Link
          href={href}
          aria-label={`Details and tickets for ${show.title}`}
          title={show.free_entry ? "Free entry" : "Details and tickets"}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 ${
            show.free_entry
              ? "border-laugh-pink text-laugh-pink"
              : "border-spotlight-yellow text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple"
          } group-data-[view=grid]/cu:absolute group-data-[view=grid]/cu:right-2 group-data-[view=grid]/cu:bottom-2 group-data-[view=grid]/cu:h-10 group-data-[view=grid]/cu:w-10 group-data-[view=grid]/cu:rounded-[10px]`}
        >
          <TicketIcon size={22} />
        </Link>
      )}
    </article>
  );
}
