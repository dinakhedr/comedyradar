import { ChartHover } from "@/components/admin/insights/chart-hover";
import { dayLabel, longDayLabel, type DayRow } from "@/lib/insights";

const W = 720;
const H = 170;
const L = 44;
const R = 12;
const T = 14;
const B = 30;

/** A round top for the y axis: a round number just above n, at least 4. */
export function niceMax(n: number) {
  if (n <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(n));
  for (const m of [1, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= n) return m * p;
  return 10 * p;
}

/**
 * Dates under a chart, Google Analytics style: the day number under every day
 * (every 2nd or more only when days are too close, e.g. 90 days), with the
 * month under the first number and wherever a new month starts.
 */
export function dayTicks(days: string[], plotWidth: number) {
  const n = days.length;
  const slot = n <= 1 ? plotWidth : plotWidth / (n - 1);
  const every = Math.max(1, Math.ceil(14 / slot));
  let lastMonth = "";
  return days.flatMap((day, i) => {
    if (i % every !== 0) return [];
    const d = new Date(`${day}T00:00:00Z`);
    const month = d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    const tick = { i, num: String(d.getUTCDate()), month: month !== lastMonth ? month : null };
    lastMonth = month;
    return [tick];
  });
}

/** The day numbers and months under a chart (viewBox units). `base` is the x axis line. */
export function DayTickLabels({ days, x, base }: { days: string[]; x: (i: number) => number; base: number }) {
  const n = days.length;
  const plot = n <= 1 ? 0 : x(n - 1) - x(0);
  return (
    <>
      {days.map((day, i) => (
        <line key={`t${day}`} x1={x(i)} x2={x(i)} y1={base} y2={base + DAY_TICK.length} stroke={DAY_TICK.stroke} strokeOpacity={DAY_TICK.opacity} strokeWidth={DAY_TICK.width} />
      ))}
      {dayTicks(days, plot || 1).map((t) => (
        <g key={`l${days[t.i]}`} fill="#4A1470" textAnchor="middle" fontWeight={700}>
          <text x={x(t.i)} y={base + 13} fontSize={DATE_FONT}>
            {t.num}
          </text>
          {t.month && (
            <text x={x(t.i)} y={base + 22} fontSize={DATE_FONT - 1} fillOpacity={0.7}>
              {t.month}
            </text>
          )}
        </g>
      ))}
    </>
  );
}

/** A tiny tick under every day on the x axis. */
export const DAY_TICK = { length: 4, stroke: "#4A1470", opacity: 0.45, width: 1 };
/** Font size of the dates under the chart (viewBox units). */
export const DATE_FONT = 8.5;

/**
 * Page views (purple) and ticket clicks (pink) per day. Hovering a day shows a
 * card with its numbers (ChartHover).
 */
export function DailyChart({ days }: { days: DayRow[] }) {
  const max = niceMax(Math.max(0, ...days.map((d) => Math.max(d.views, d.clicks))));
  const n = days.length;
  const x = (i: number) => (n <= 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const line = (key: "views" | "clicks") => days.map((d, i) => `${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  const items = days.map((d) => ({
    title: longDayLabel(d.day),
    rows: [
      { label: "Page views", value: d.views.toLocaleString("en"), color: "#4A1470" },
      { label: "Ticket clicks", value: d.clicks.toLocaleString("en"), color: "#FF4D8D" },
      { label: "People", value: d.people.toLocaleString("en"), color: "#C9B8E0" },
    ],
  }));
  const totalViews = days.reduce((s, d) => s + d.views, 0);
  const totalClicks = days.reduce((s, d) => s + d.clicks, 0);

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-4 text-xs font-bold">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-radar-plum" aria-hidden="true" />
          Page views
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-laugh-pink" aria-hidden="true" />
          Ticket clicks
        </span>
      </div>
      <ChartHover width={W} left={L} right={R} items={items}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Daily chart: ${totalViews} page views and ${totalClicks} ticket clicks from ${dayLabel(days[0]?.day ?? "")} to ${dayLabel(days[n - 1]?.day ?? "")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#F1EAFB" strokeWidth={1.5} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fontWeight={700} fill="#4A1470">
              {Math.round(t).toLocaleString("en")}
            </text>
          </g>
        ))}
        <DayTickLabels days={days.map((d) => d.day)} x={x} base={H - B} />
        <polyline pointerEvents="none" points={line("views")} fill="none" stroke="#4A1470" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <polyline pointerEvents="none" points={line("clicks")} fill="none" stroke="#FF4D8D" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </ChartHover>
    </figure>
  );
}
