import Link from "next/link";
import { CalendarIcon, ChevronRight } from "../icons";

/**
 * Show full calendar as a card (Dina, 2026-12-20, option B with the calendar icon):
 * a calendar icon tile, the words and a short line centred beside it, and an arrow.
 * 72 px tall in place of 108.
 */
export function WhatsOnCalendarCard() {
  return (
    <Link
      href="/shows/calendar"
      className="flex min-h-[72px] items-center gap-3.5 rounded-[18px] bg-spotlight-yellow py-2.5 pr-3 pl-3 text-radar-purple shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-radar-purple text-spotlight-yellow">
        <CalendarIcon size={30} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="font-display text-[18px] leading-none uppercase tracking-[0.03em]">Show full calendar</span>
        <span className="text-small leading-tight font-bold">Every show, day by day</span>
      </span>
      <ChevronRight size={22} className="shrink-0" />
    </Link>
  );
}
