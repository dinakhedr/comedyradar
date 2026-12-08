import Link from "next/link";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { cardBadge, lineupRest, performerHref, showHref, type BadgeInfo } from "@/lib/show-display";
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
 */
export function ShowCard({ show, now, badge: override }: { show: ShowRow; now: Date; badge?: BadgeInfo | null }) {
  const badge = override !== undefined ? override : cardBadge(show);
  const date = showCardDate(new Date(show.starts_at), now);
  const performer = performerHref(show);
  const place = [show.venue_name, show.city_name].filter(Boolean).join(", ");
  // Whole lineup on one line, main act first (Dina, 2026-12-01, option A), only when
  // "Show all comedians equally" is ticked (2026-12-02); cut with "…" when long.
  const rest = lineupRest(show);
  // A show organiser's show (Dina, 2026-12-08) names only its comedians: they are the draw.
  const lead = show.headliner_is_organiser && rest.length > 0 ? null : show.headliner_name;
  const names = lead ? [lead, ...rest].join(", ") : rest.join(", ") || undefined;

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
            <span className="absolute top-2.5 left-2.5 hidden max-w-[calc(100%-20px)] md:block">
              <CardPill tone={badge.tone} icon={badge.icon}>
                {badge.label}
              </CardPill>
            </span>
          </>
        )}
      </div>
      <DateStrip day={date.day} month={date.month} time={date.time} tonight={date.tonight} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-1.5 md:px-[18px] md:pt-4 md:pb-[18px]">
        <DateStrip day={date.day} month={date.month} time={date.time} tonight={date.tonight} small />
        <h3 className="truncate text-base font-extrabold md:text-[19px] md:leading-snug" title={show.title}>
          <Link href={showHref(show)} className="hover:underline">
            <bdi lang={langOf(show.title)}>{show.title}</bdi>
          </Link>
        </h3>
        <p className="truncate text-[13px] text-lavender-text md:text-[15px] md:font-bold md:text-white" title={rest.length ? names : undefined}>
          {lead &&
            (performer ? (
              <Link href={performer} className="hover:underline">
                {lead}
              </Link>
            ) : (
              lead
            ))}
          {rest.length > 0 && `${lead ? ", " : ""}${rest.join(", ")}`}
          <span className="md:hidden">
            {names ? " · " : ""}
            {show.city_name}
          </span>
        </p>
        <p className="hidden truncate text-small text-lavender-text md:block" title={place}>
          {place}
        </p>
        <div className="hidden items-center gap-4 pt-3 md:mt-auto md:flex md:flex-wrap">
          <TicketButton show={show} outline />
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
        <TicketButton show={show} shortLabels outline />
      </div>
    </article>
  );
}

/**
 * The date and time on one line: "5 DEC | 6:00 PM" (or "TONIGHT | 9:30 PM" in pink).
 * Desktop: a full-width strip under the poster. Phone (`small`): a chip above the title.
 */
function DateStrip({
  day,
  month,
  time,
  tonight,
  small = false,
}: {
  day: number;
  month: string;
  time: string;
  tonight: boolean;
  small?: boolean;
}) {
  const colors = tonight ? "bg-laugh-pink text-white" : "bg-spotlight-yellow text-radar-purple";
  const label = tonight ? "TONIGHT" : `${day} ${month}`;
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
  return (
    <p className={`hidden items-center gap-2.5 px-[18px] py-2.5 font-extrabold md:flex ${colors}`}>
      <span className="pt-[3px] font-display text-[22px] leading-none">{label}</span>
      <span aria-hidden="true" className={`h-[18px] w-0.5 ${tonight ? "bg-white/55" : "bg-radar-purple/30"}`} />
      <span className="text-base leading-none">{time}</span>
    </p>
  );
}
