import { dayLabel, type DayRow } from "@/lib/insights";

const W = 720;
const H = 230;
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

/**
 * Page views (purple) and ticket clicks (pink) per day, with a yellow dot on
 * days that had a show. Hovering a day draws a dotted line and shows its numbers (native tooltip).
 */
export function DailyChart({ days }: { days: DayRow[] }) {
  const max = niceMax(Math.max(0, ...days.map((d) => Math.max(d.views, d.clicks))));
  const n = days.length;
  const x = (i: number) => (n <= 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const line = (key: "views" | "clicks") => days.map((d, i) => `${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  const labelEvery = Math.max(1, Math.ceil(n / 5));
  const slot = n <= 1 ? W - L - R : (W - L - R) / (n - 1);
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
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border border-radar-purple bg-spotlight-yellow" aria-hidden="true" />
          Show day
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Daily chart: ${totalViews} page views and ${totalClicks} ticket clicks from ${dayLabel(days[0]?.day ?? "")} to ${dayLabel(days[n - 1]?.day ?? "")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#F1EAFB" strokeWidth={1.5} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fontWeight={700} fill="#4A1470">
              {Math.round(t).toLocaleString("en")}
            </text>
          </g>
        ))}
        {days.map((d, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={d.day} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fontWeight={700} fill="#4A1470">
              {dayLabel(d.day)}
            </text>
          ) : null,
        )}
        {days.map((d, i) => (
          <g key={`h${d.day}`} className="group">
            <line
              x1={x(i)}
              x2={x(i)}
              y1={T}
              y2={H - B}
              stroke="#2B0B4F"
              strokeWidth={1.5}
              strokeDasharray="3 4"
              className="opacity-0 transition-opacity group-hover:opacity-60"
            />
            <rect x={x(i) - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent">
              <title>
                {`${dayLabel(d.day)}: ${d.views.toLocaleString("en")} page views, ${d.clicks.toLocaleString("en")} ticket clicks, ${d.people.toLocaleString("en")} people${d.shows ? `, ${d.shows} ${d.shows === 1 ? "show" : "shows"}` : ""}`}
              </title>
            </rect>
          </g>
        ))}
        <polyline pointerEvents="none" points={line("views")} fill="none" stroke="#4A1470" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        <polyline pointerEvents="none" points={line("clicks")} fill="none" stroke="#FF4D8D" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {days.map((d, i) =>
          d.shows > 0 ? <circle pointerEvents="none" key={`s${d.day}`} cx={x(i)} cy={y(d.views)} r={4.5} fill="#FFD60A" stroke="#2B0B4F" strokeWidth={1.5} /> : null,
        )}
      </svg>
    </figure>
  );
}
