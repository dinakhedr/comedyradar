import Link from "next/link";
import { Suspense } from "react";
import { cairoParts } from "@/lib/dates";
import { pageNow } from "@/lib/page-clock";
import { ChevronRight } from "../icons";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Today's date as a small calendar page, in Cairo time. */
async function DateTile() {
  const t = cairoParts(await pageNow());
  return <TileFrame month={MONTHS[t.month - 1]} day={String(t.day)} />;
}

function TileFrame({ month, day }: { month: string; day: string }) {
  return (
    <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 flex-col overflow-hidden rounded-xl bg-radar-purple">
      <span className="flex h-4 items-center justify-center bg-laugh-pink text-[10px] leading-none font-extrabold text-white">{month}</span>
      <span className="flex flex-1 items-center justify-center font-display text-[22px] leading-none text-spotlight-yellow">{day}</span>
    </span>
  );
}

/**
 * Show full calendar as a date card (Dina, 2026-12-20, option B): today's date tile,
 * the words and a short line centred beside it, and an arrow. 72 px tall in place of 108.
 */
export function WhatsOnCalendarCard() {
  return (
    <Link
      href="/shows/calendar"
      className="flex min-h-[72px] items-center gap-3.5 rounded-[18px] bg-spotlight-yellow py-2.5 pr-3 pl-3 text-radar-purple shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <Suspense fallback={<TileFrame month="" day="" />}>
        <DateTile />
      </Suspense>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="font-display text-[18px] leading-none uppercase tracking-[0.03em]">Show full calendar</span>
        <span className="text-small leading-tight font-bold">Every show, day by day</span>
      </span>
      <ChevronRight size={22} className="shrink-0" />
    </Link>
  );
}
