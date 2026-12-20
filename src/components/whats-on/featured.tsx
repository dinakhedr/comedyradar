import Link from "next/link";
import { getWhatsOnFeatured } from "@/lib/data/home";
import { showCardDate } from "@/lib/dates";
import { pageNow } from "@/lib/page-clock";
import { showHref } from "@/lib/show-display";
import { PosterImage } from "../placeholder-image";
import { FeaturedScroller } from "./featured-scroller";

/**
 * Featured: a row of show posters people can swipe. Only the shows switched on with
 * the sparkle icon in Admin > Shows and tours (Dina, 2026-12-20); with none, no section.
 * Each frame has the tall poster's own 3:4 shape, so no edge is cut.
 */
export async function WhatsOnFeatured() {
  const shows = await getWhatsOnFeatured();
  if (shows.length === 0) return null;
  const now = await pageNow();

  return (
    <section aria-labelledby="whats-on-featured">
      <h2 id="whats-on-featured" className="mb-2.5 px-[22px] text-xs font-extrabold tracking-[0.12em] text-spotlight-yellow uppercase">
        Featured
      </h2>
      <FeaturedScroller>
      <ul className="flex w-max snap-x snap-mandatory gap-3 scroll-px-[22px] px-[22px] pb-1">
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
                  className="h-[176px] w-[132px] rounded-[14px]"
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
      </FeaturedScroller>
    </section>
  );
}

export function WhatsOnFeaturedSkeleton() {
  return (
    <div aria-hidden="true" className="flex gap-3 overflow-hidden px-[22px]">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-[242px] w-[132px] shrink-0 animate-pulse rounded-[14px] bg-radar-plum motion-reduce:animate-none" />
      ))}
    </div>
  );
}
