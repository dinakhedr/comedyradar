import Link from "next/link";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { cardBadge, performerHref, showHref, type BadgeInfo } from "@/lib/show-display";
import { CardPill } from "./badge";
import { InfoIcon } from "./icons";
import { PosterImage } from "./placeholder-image";
import { TicketButton } from "./ticket-button";

/**
 * Coming up card: a grid card on desktop, a compact row on mobile. No prices.
 * Date (Dina, 2026-11-28): a yellow panel on the poster with month and day number,
 * the time in its own panel, and a pink TONIGHT label for today's shows.
 */
export function ShowCard({ show, now, badge: override }: { show: ShowRow; now: Date; badge?: BadgeInfo | null }) {
  const badge = override !== undefined ? override : cardBadge(show);
  const date = showCardDate(new Date(show.starts_at), now);
  const performer = performerHref(show);
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");

  return (
    <article className="relative flex items-center gap-3 rounded-2xl bg-radar-plum p-3 md:flex-col md:items-stretch md:gap-0 md:overflow-hidden md:rounded-card md:p-0">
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
            <span className="absolute top-2.5 left-2.5 hidden max-w-[calc(100%-100px)] md:block">
              <CardPill tone={badge.tone} icon={badge.icon}>
                {badge.label}
              </CardPill>
            </span>
          </>
        )}
        <DatePanel month={date.month} day={date.day} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1.5 md:px-[18px] md:pt-4 md:pb-[18px]">
        <div className="md:flex md:items-start md:gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1.5">
            <h3 className="truncate text-base font-extrabold md:whitespace-normal md:text-[19px] md:leading-snug">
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
          {/* Time: a panel beside the title on desktop, a small chip under the name on phones. */}
          <div className="mt-1 flex items-center gap-1.5 md:mt-0 md:shrink-0 md:flex-col md:justify-center md:gap-0.5 md:rounded-[10px] md:border-[1.5px] md:border-spotlight-yellow/55 md:bg-radar-purple md:px-3 md:py-2">
            {date.tonight && (
              <span className="text-[13px] font-extrabold tracking-wide text-laugh-pink md:text-[11px] md:leading-none md:tracking-[0.1em]">
                TONIGHT
              </span>
            )}
            <span className="rounded-lg border-[1.5px] border-spotlight-yellow/55 bg-radar-purple px-2 py-0.5 text-[13px] font-extrabold whitespace-nowrap text-spotlight-yellow md:rounded-none md:border-0 md:bg-transparent md:p-0 md:text-lg md:leading-none">
              {date.time}
            </span>
          </div>
        </div>
        <Link
          href={showHref(show)}
          aria-label={`More details about ${show.title}`}
          className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 self-start text-[13px] font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white md:hidden"
        >
          <InfoIcon size={16} />
          More details
        </Link>
        <div className="hidden items-center gap-4 pt-2 md:mt-auto md:flex md:flex-wrap">
          <TicketButton show={show} />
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
        <TicketButton show={show} shortLabels />
      </div>
    </article>
  );
}

/** Yellow month + day panel on the poster corner (small and overlapping the corner on phones). */
function DatePanel({ month, day }: { month: string; day: number }) {
  return (
    <span className="absolute -top-1.5 -right-2 flex w-10 flex-col items-center rounded-[10px] bg-spotlight-yellow pt-1 pb-0.5 text-radar-purple shadow-[0_4px_12px_rgba(0,0,0,0.35)] md:top-2.5 md:right-2.5 md:w-16 md:rounded-[14px] md:pt-2 md:pb-1.5">
      <span className="text-[9px] leading-none font-extrabold tracking-[0.12em] md:text-[13px]">{month}</span>
      <span className="font-display text-xl leading-none md:pt-1 md:text-[34px]">{day}</span>
    </span>
  );
}
