import Link from "next/link";
import { Suspense } from "react";
import { getPastShows, wantsAllPast, type PastFor, type PastShows } from "@/lib/data/past-shows";
import type { ShowRow } from "@/lib/data/types";
import { ShowCard } from "./show-card";

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * "Past shows" on a comedian, group or venue page (Dina, 2026-12-09): the last 4 as
 * ENDED cards, newest first, and "Show more past shows" (?past=all) for the rest.
 * Hidden when there are none. `preview` is the first 4, read with the page.
 */
export function PastShowsSection({
  of,
  preview,
  searchParams,
  path,
  className,
  headingClass,
  now,
}: {
  now: Date;
  of: PastFor;
  preview: PastShows;
  searchParams: SP;
  /** The page's own address, for the Show more / Show fewer links. */
  path: string;
  className: string;
  headingClass: string;
}) {
  if (preview.total === 0) return null;
  return (
    <section id="past-shows" aria-labelledby="past-title" className={`${className} flex scroll-mt-4 flex-col gap-4 pb-10 md:gap-5 md:pb-14`}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="past-title" className={headingClass}>
          Past <span className="text-spotlight-yellow">shows</span>
        </h2>
        <p className="text-[14px] text-lavender-text md:text-[15px]">
          {preview.total} {preview.total === 1 ? "show" : "shows"} on Comedy Radar
        </p>
      </div>
      <Suspense fallback={<PastGrid shows={preview.shows} now={now} />}>
        <PastList of={of} preview={preview} searchParams={searchParams} path={path} now={now} />
      </Suspense>
    </section>
  );
}

async function PastList({
  of,
  preview,
  searchParams,
  path,
  now,
}: {
  of: PastFor;
  preview: PastShows;
  searchParams: SP;
  path: string;
  now: Date;
}) {
  const all = wantsAllPast(await searchParams);
  const data = all ? await getPastShows(of, true) : preview;
  const button =
    "inline-flex min-h-12 items-center justify-center self-center rounded-button border-2 border-spotlight-yellow px-6 text-[15px] font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple";
  return (
    <>
      <PastGrid shows={data.shows} now={now} />
      {!all && data.total > data.shows.length && (
        <Link href={`${path}?past=all#past-shows`} scroll={false} className={button}>
          Show more past shows
        </Link>
      )}
      {all && data.total > preview.shows.length && (
        <Link href={`${path}#past-shows`} scroll={false} className={button}>
          Show fewer
        </Link>
      )}
    </>
  );
}

function PastGrid({ shows, now }: { shows: ShowRow[]; now: Date }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-5">
      {shows.map((s) => (
        <ShowCard key={s.id} show={s} now={now} />
      ))}
    </div>
  );
}
