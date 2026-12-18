"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "../icons";
import { useFilterNav } from "./filter-nav";

/**
 * Pick dates as a small month calendar in the site's colours (Dina, 2026-12-12:
 * the phone's own date boxes looked out of place). Tap a first and a last day; the
 * dates apply and the calendar closes at once (Dina, 2026-12-18). The same day twice
 * picks that one day.
 */
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type YM = { y: number; m: number };
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const ymOf = (day: string): YM => ({
  y: Number(day.slice(0, 4)),
  m: Number(day.slice(5, 7)),
});
const addMonths = (a: YM, n: number): YM => {
  const t = a.y * 12 + (a.m - 1) + n;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
};
const key = (a: YM) => a.y * 12 + a.m;
const label = (day: string) =>
  `${Number(day.slice(8))} ${SHORT[Number(day.slice(5, 7)) - 1]}`;

export function DateRangePicker({
  baseHref,
  from: initialFrom,
  to: initialTo,
  today,
  allowPast,
  idPrefix,
}: {
  /** The current view's address with every other filter kept (from and to are added here). */
  baseHref: string;
  from: string | null;
  to: string | null;
  /** Today in Cairo (YYYY-MM-DD). */
  today: string;
  /** The calendar view can pick past days; the list cannot. */
  allowPast: boolean;
  idPrefix: string;
}) {
  const router = useRouter();
  const nav = useFilterNav();
  const root = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<string | null>(initialFrom);
  const [to, setTo] = useState<string | null>(initialTo);
  const todayYM = ymOf(today);
  const [month, setMonth] = useState<YM>(
    initialFrom ? ymOf(initialFrom) : todayYM,
  );
  const minYM = allowPast ? addMonths(todayYM, -12) : todayYM;
  const maxYM = addMonths(todayYM, 12);

  const first = new Date(Date.UTC(month.y, month.m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array(first).fill(null),
    ...Array.from({ length: days }, (_, i) => iso(month.y, month.m, i + 1)),
  ];

  const apply = (a: string, b: string) => {
    const [path, qs = ""] = baseHref.split("?");
    const p = new URLSearchParams(qs);
    p.set("when", "dates");
    p.set("from", a);
    p.set("to", b);
    const href = `${path}?${p.toString()}`;
    // Close the Pick dates box this calendar sits in.
    root.current?.closest("details")?.removeAttribute("open");
    if (nav) nav.go(href, undefined, "when");
    else router.push(href, { scroll: false });
  };

  const pick = (day: string) => {
    if (!from || to) {
      setFrom(day);
      setTo(null);
      return;
    }
    const [a, b] = day < from ? [day, from] : [from, day];
    setFrom(a);
    setTo(b);
    apply(a, b);
  };

  const summary = !from
    ? "Tap the first day"
    : to
      ? to !== from
        ? `${label(from)} – ${label(to)}`
        : label(from)
      : "Now tap the last day";
  const arrow =
    "flex h-8 w-8 items-center justify-center rounded-full border border-plum-line text-white hover:border-spotlight-yellow disabled:border-plum-deep disabled:text-plum-line";

  return (
    <div
      ref={root}
      className="mt-2 flex flex-col gap-2.5 rounded-[14px] border border-plum-line bg-radar-purple p-3"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          disabled={key(month) <= key(minYM)}
          onClick={() => setMonth(addMonths(month, -1))}
          className={arrow}
        >
          <ChevronLeft size={16} />
        </button>
        <p
          id={`${idPrefix}-month`}
          className="font-display text-[18px] leading-none tracking-[1px]"
          aria-live="polite"
        >
          {MONTHS[month.m - 1].toUpperCase()}{" "}
          <span className="text-spotlight-yellow">{month.y}</span>
        </p>
        <button
          type="button"
          aria-label="Next month"
          disabled={key(month) >= key(maxYM)}
          onClick={() => setMonth(addMonths(month, 1))}
          className={arrow}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div
        role="grid"
        aria-labelledby={`${idPrefix}-month`}
        className="grid grid-cols-7 gap-y-1"
      >
        {WEEKDAYS.map((d, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="pb-1 text-center text-[11px] font-extrabold text-lavender-text"
          >
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} aria-hidden="true" />;
          const off = !allowPast && day < today;
          const end = day === from || day === to;
          const inside = !!(from && to && day > from && day < to);
          // The band between the first and last day joins the days into one strip.
          const band = from && to && from !== to && (inside || end);
          const bandShape = band
            ? day === from
              ? "rounded-l-full bg-radar-plum"
              : day === to
                ? "rounded-r-full bg-radar-plum"
                : "bg-radar-plum"
            : "";
          return (
            <span key={day} className={`flex justify-center ${bandShape}`}>
              <button
                type="button"
                disabled={off}
                aria-pressed={end || inside}
                aria-label={`${Number(day.slice(8))} ${MONTHS[month.m - 1]}`}
                onClick={() => pick(day)}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-bold ${
                  end
                    ? "bg-spotlight-yellow text-radar-purple"
                    : off
                      ? "text-plum-line"
                      : day === today
                        ? "text-white ring-2 ring-laugh-pink ring-inset hover:bg-plum-deep"
                        : "text-white hover:bg-plum-deep"
                }`}
              >
                {Number(day.slice(8))}
              </button>
            </span>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p
          className="text-[13px] font-semibold text-lavender-text"
          aria-live="polite"
        >
          {summary}
        </p>
        {from && (
          <button
            type="button"
            onClick={() => {
              setFrom(null);
              setTo(null);
            }}
            className="min-h-9 text-[13px] font-bold text-spotlight-yellow underline"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
