import Link from "next/link";
import { CalendarIcon } from "@/components/icons";
import { DATA_START, dayLabel, periodHref, PERIODS, type Period } from "@/lib/insights";

const chip = "flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-extrabold";
const on = "border-radar-purple bg-radar-purple text-white";
const off = "border-radar-purple/15 bg-white text-radar-purple hover:border-radar-purple/40";
const dateInput =
  "min-h-11 rounded-button border-2 border-radar-purple/20 bg-white px-3 text-sm font-bold text-radar-purple focus:border-radar-purple/50 focus:outline-none";

/**
 * Date choices for admin Overview and Insights: All time, This week, This month,
 * This year, and Pick dates (a from–to form that opens under the chips). Works
 * without JavaScript: every choice is a link or a GET form.
 */
export function PeriodPicker({
  period,
  range,
  base,
  today,
  keep = {},
}: {
  period: Period;
  /** The days now shown, to fill the Pick dates form. */
  range: { from: string; to: string };
  base: string;
  today: string;
  /** Other query values to keep, e.g. { ga: "all" }. */
  keep?: Record<string, string>;
}) {
  const custom = period.key === "custom";
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Dates" className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={periodHref(base, { key: p.key }, keep)}
            aria-current={p.key === period.key ? "page" : undefined}
            className={`${chip} ${p.key === period.key ? on : off}`}
          >
            {p.label}
          </Link>
        ))}
        <details className="relative">
          <summary className={`${chip} cursor-pointer list-none [&::-webkit-details-marker]:hidden ${custom ? on : off}`} aria-current={custom ? "page" : undefined}>
            <CalendarIcon size={16} />
            {custom ? `${dayLabel(range.from)} – ${dayLabel(range.to)}` : "Pick dates"}
          </summary>
          <form action={base} className="absolute top-full left-0 z-20 mt-2 flex w-max max-w-[calc(100vw-2rem)] flex-wrap items-end gap-3 rounded-card bg-white p-3 shadow-[0_8px_24px_rgba(43,11,79,0.18)]">
            <input type="hidden" name="period" value="custom" />
            {Object.entries(keep).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            <label className="flex flex-col gap-1 text-xs font-extrabold">
              From
              <input type="date" name="from" required defaultValue={range.from} min={DATA_START} max={today} className={dateInput} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-extrabold">
              To
              <input type="date" name="to" required defaultValue={range.to} min={DATA_START} max={today} className={dateInput} />
            </label>
            <button type="submit" className="min-h-11 rounded-button bg-radar-purple px-5 text-sm font-extrabold text-white hover:bg-radar-plum">
              Show
            </button>
          </form>
        </details>
      </nav>
    </div>
  );
}
