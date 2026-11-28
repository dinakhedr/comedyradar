import Link from "next/link";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { cardBadge, performerHref, showHref, type BadgeInfo } from "@/lib/show-display";
import { CardPill } from "./badge";
import { InfoIcon } from "./icons";
import { PosterImage } from "./placeholder-image";
import { TicketButton } from "./ticket-button";

/**
 * Coming up card: a grid card on desktop, a compact card on mobile. No prices.
 * Date (Dina, 2026-11-28): the poster stays clean; one yellow plate beside the title
 * shows month, big day number, a thin line, then the time. Today's shows turn the
 * plate pink with TONIGHT on top. On phones the buttons sit on a line underneath.
 */
export function ShowCard({ show, now, badge: override }: { show: ShowRow; now: Date; badge?: BadgeInfo | null }) {
  const badge = override !== undefined ? override : cardBadge(show);
  const date = showCardDate(new Date(show.starts_at), now);
  const performer = performerHref(show);
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");

  return (
    <article className="relative flex flex-col gap-3 rounded-2xl bg-radar-plum p-3.5 md:gap-0 md:overflow-hidden md:rounded-card md:p-0">
      <div className="flex items-center gap-3 md:flex-col md:items-stretch md:gap-0">
        <div className="relative shrink-0">
          <PosterImage
            src={show.poster_url}
            alt=""
            iconSize={40}
            phoneCrop
            className="h-[72px] w-[72px] rounded-xl md:aspect-[1376/768] md:h-auto md:w-full md:rounded-none"
          />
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
        <div className="flex min-w-0 flex-1 items-center gap-3 md:items-start md:gap-3.5 md:px-[18px] md:pt-[18px]">
          <div className="flex min-w-0 flex-1 flex-col gap-1 md:gap-1.5 md:pt-0.5">
            <h3 className="truncate text-base font-extrabold md:whitespace-normal md:text-[19px] md:leading-tight">
              <Link href={showHref(show)} className="hover:underline">
                {show.title}
              </Link>
            </h3>
            <p className="truncate text-[13px] text-lavender-text md:text-[15px] md:font-bold md:text-white">
              {show.headliner_name &&
                (performer ? (
                  <Link href={performer} className="hover:underline">
                    {show.headliner_name}
                  </Link>
                ) : (
                  show.headliner_name
                ))}
              <span className="md:hidden">
                {show.headliner_name ? " · " : ""}
                {show.city_name}
              </span>
            </p>
            <p className="hidden text-small text-lavender-text md:block">{place}</p>
          </div>
          <DatePlate month={date.month} day={date.day} time={date.time} tonight={date.tonight} />
        </div>
      </div>
      {/* Phones: buttons on their own line, lined up under the show name. */}
      <div className="flex items-center gap-[18px] pl-[84px] md:hidden">
        <TicketButton show={show} />
        <MoreDetails show={show} />
      </div>
      <div className="hidden items-center gap-4 px-[18px] pt-[18px] pb-[18px] md:mt-auto md:flex md:flex-wrap">
        <TicketButton show={show} />
        <MoreDetails show={show} />
      </div>
    </article>
  );
}

function MoreDetails({ show }: { show: ShowRow }) {
  return (
    <Link
      href={showHref(show)}
      aria-label={`More details about ${show.title}`}
      className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white md:text-sm"
    >
      <InfoIcon size={18} />
      More details
    </Link>
  );
}

/**
 * Yellow plate: month, big day number, a thin line, then the time (pink with TONIGHT for today).
 * Luckiest Guy leaves extra room under its numbers, so the day has a negative bottom margin
 * to keep the gaps above and below it even (Dina, 2026-11-28).
 */
function DatePlate({ month, day, time, tonight }: { month: string; day: number; time: string; tonight: boolean }) {
  return (
    <div
      className={`flex w-[68px] shrink-0 flex-col items-center rounded-xl pt-2 pb-[9px] text-center shadow-[0_2px_8px_rgba(0,0,0,0.25)] md:w-[88px] md:rounded-[14px] md:pt-3 ${
        tonight ? "bg-laugh-pink text-white" : "bg-spotlight-yellow text-radar-purple"
      }`}
    >
      {tonight && (
        <span className="pb-1 text-[8.5px] leading-none font-extrabold tracking-[0.12em] md:pb-[7px] md:text-[10px]">
          TONIGHT
        </span>
      )}
      <span className="text-[10px] leading-none font-extrabold tracking-[0.12em] md:text-xs">{month}</span>
      <span className="-mb-[7px] pt-[5px] font-display text-2xl leading-none md:-mb-2.5 md:pt-2 md:text-[32px]">
        {day}
      </span>
      <span
        aria-hidden="true"
        className={`mt-1.5 mb-[5px] h-0 self-stretch border-t-2 mx-[9px] md:mx-3 md:mt-2 md:mb-[7px] ${
          tonight ? "border-white/50" : "border-radar-purple/28"
        }`}
      />
      <span className="text-xs leading-none font-extrabold whitespace-nowrap md:text-[15px]">{time}</span>
    </div>
  );
}
