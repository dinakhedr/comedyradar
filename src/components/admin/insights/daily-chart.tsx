import { ChartHover } from "@/components/admin/insights/chart-hover";
import { dayLabel, longDayLabel, type DayRow } from "@/lib/insights";

const W = 720;
const H = 170;
const L = 44;
const R = 12;
const T = 14;
const B = 28;

/** A round top for the y axis: a round number just above n, at least 4. */
export function niceMax(n: number) {
  if (n <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(n));
  for (const m of [1, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= n) return m * p;
  return 10 * p;
}

/** Which days get a date under the chart: every `every`-th day and the last one, skipping a date that would sit on top of the last. */
export const showDayLabel = (i: number, n: number, every: number) => i === n - 1 || (i % every === 0 && n - 1 - i >= every * 0.6);

/** A tiny tick under every day on the x axis. */
export const DAY_TICK = { length: 4, stroke: "#4A1470", opacity: 0.45, width: 1 };
/** Font size of the dates under the chart (viewBox units). */
export const DATE_FONT = 9;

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
  const labelEvery = Math.max(1, Math.ceil(n / 5));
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
        {days.map((d, i) => (
          <line key={`t${d.day}`} x1={x(i)} x2={x(i)} y1={H - B} y2={H - B + DAY_TICK.length} stroke={DAY_TICK.stroke} strokeOpacity={DAY_TICK.opacity} strokeWidth={DAY_TICK.width} />
        ))}
        {days.map((d, i) =>
          showDayLabel(i, n, labelEvery) ? (
            <text key={d.day} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={DATE_FONT} fontWeight={700} fill="#4A1470">
              {dayLabel(d.day)}
            </text>
          ) : null,
        )}
        <polyline pointerEvents="none" points={line("views")} fill="none" stroke="#4A1470" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <polyline pointerEvents="none" points={line("clicks")} fill="none" stroke="#FF4D8D" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </ChartHover>
    </figure>
  );
}
