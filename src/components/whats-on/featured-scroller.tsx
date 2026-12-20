"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "../icons";

const ARROW =
  "absolute top-[66px] z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-spotlight-yellow text-radar-purple shadow-[0_4px_14px_rgba(0,0,0,0.4)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * The Featured row with arrows (Dina, 2026-12-20): on phones it is easy to miss that
 * the row scrolls, so a yellow arrow and a soft fade sit on the side that has more
 * posters. Tapping an arrow moves one poster along; swiping still works.
 */
export function FeaturedScroller({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ back: false, next: false });

  const check = () => {
    const el = row.current;
    if (!el) return;
    setMore({ back: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const move = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * 144, behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <div className="relative">
      <div ref={row} onScroll={check} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      {more.back && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-radar-purple to-transparent" />
          <button type="button" onClick={() => move(-1)} aria-label="Earlier featured shows" className={`${ARROW} left-2`}>
            <ChevronLeft size={20} />
          </button>
        </>
      )}
      {more.next && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-radar-purple to-transparent" />
          <button type="button" onClick={() => move(1)} aria-label="More featured shows" className={`${ARROW} right-2`}>
            <ChevronRight size={20} />
          </button>
        </>
      )}
    </div>
  );
}
