import Link from "next/link";
import { getHomeSettings, getSpotlight } from "@/lib/data/home";
import { getShowsPage } from "@/lib/data/shows";
import type { ShowRow } from "@/lib/data/types";
import { showCardDate } from "@/lib/dates";
import { pageNow } from "@/lib/page-clock";
import { showHref } from "@/lib/show-display";
import { DEFAULT_FILTERS } from "@/lib/shows-filters";
import { PosterImage } from "../placeholder-image";

const MAX_FEATURED = 8;

/**
 * Featured: a row of show posters people can swipe. The shows picked in
 * Admin > Spotlight first; with none picked, this week's shows; with none at all,
 * no section.
 */
export async function WhatsOnFeatured() {
  const settings = await getHomeSettings();
  const slides = await getSpotlight(settings.spotlightSlides);
  let shows: ShowRow[] = slides.map((s) => s.show);
  if (shows.length === 0) shows = (await getShowsPage({ ...DEFAULT_FILTERS, when: "week" })).shows;
  shows = shows.slice(0, MAX_FEATURED);
  if (shows.length === 0) return null;
  const now = await pageNow();

  return (
    <section aria-labelledby="whats-on-featured">
      <h2 id="whats-on-featured" className="mb-2.5 px-[22px] text-xs font-extrabold tracking-[0.12em] text-spotlight-yellow uppercase">
        Featured
      </h2>
      <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-[22px] px-[22px] pb-1 [scrollbar-width:none]">
        {shows.map((show) => {
          const d = showCardDate(new Date(show.starts_at), now);
          return (
            <li key={show.id} className="w-[132px] shrink-0 snap-start">
              <Link href={showHref(show)} className="group flex flex-col gap-1.5 hover:text-spotlight-yellow">
                <PosterImage
                  src={show.poster_tall_url ?? show.poster_url}
                  alt=""
                  iconSize={32}
                  tall
                  className="h-[164px] w-[132px] rounded-[14px]"
                />
                <span className={`text-xs font-extrabold ${d.tonight ? "text-laugh-pink" : "text-spotlight-yellow"}`}>
                  {d.tonight ? `Tonight, ${d.time}` : `${d.day} ${d.month}, ${d.time}`}
                </span>
                <span className="line-clamp-2 text-small leading-tight font-extrabold">{show.title}</span>
                {show.venue_name && <span className="truncate text-xs text-lavender-text">{show.venue_name}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function WhatsOnFeaturedSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3 overflow-hidden px-[22px]">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-[230px] w-[132px] shrink-0 animate-pulse rounded-[14px] bg-radar-plum motion-reduce:animate-none" />
      ))}
    </div>
  );
}
