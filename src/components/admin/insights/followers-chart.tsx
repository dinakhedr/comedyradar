import { niceMax } from "@/components/admin/insights/daily-chart";
import { dayLabel } from "@/lib/insights";
import type { FollowerDay } from "@/lib/instagram";

const W = 720;
const H = 150;
const L = 52;
const R = 12;
const T = 14;
const B = 28;

/** Round y axis bounds around the counts, so small daily changes stay visible. */
export function followerScale(values: number[]) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const spread = niceMax(Math.max(4, hi - lo));
  const step = spread / 4;
  const min = Math.max(0, Math.floor(lo / step) * step - (hi === lo ? 2 * step : 0));
  let max = min + spread;
  while (max < hi) max += step;
  return { min, max };
}

/**
 * Instagram followers per day for every day of the period (days without a count
 * are left blank). Hovering a day draws a dotted line and shows its number.
 */
export function FollowersChart({ all, days }: { all: string[]; days: FollowerDay[] }) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const { min, max } = followerScale(days.map((d) => d.followers));
  const n = all.length;
  const x = (i: number) => (n <= 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - (v - min) / (max - min));
  const points = all.flatMap((day, i) => {
    const d = byDay.get(day);
    return d ? [{ i, d }] : [];
  });
  const ticks = [0, 1, 2, 3, 4].map((k) => min + ((max - min) * k) / 4);
  const labelEvery = Math.max(1, Math.ceil(n / 5));
  const slot = n <= 1 ? W - L - R : (W - L - R) / (n - 1);
  const first = points[0]?.d;
  const last = points.at(-1)?.d;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={first && last ? `Instagram followers: ${first.followers} on ${dayLabel(first.day)}, ${last.followers} on ${dayLabel(last.day)}` : "Instagram followers"}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#F1EAFB" strokeWidth={1.5} />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fontWeight={700} fill="#4A1470">
            {Math.round(t).toLocaleString("en")}
          </text>
        </g>
      ))}
      {all.map((day, i) =>
        i % labelEvery === 0 || i === n - 1 ? (
          <text key={day} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={11} fontWeight={700} fill="#4A1470">
            {dayLabel(day)}
          </text>
        ) : null,
      )}
      {points.map(({ i, d }, k) => {
        const prev = points[k - 1]?.d;
        const diff = prev ? d.followers - prev.followers : null;
        return (
          <g key={`h${d.day}`} className="group">
            <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke="#2B0B4F" strokeWidth={1.5} strokeDasharray="3 4" className="opacity-0 transition-opacity group-hover:opacity-60" />
            <rect x={x(i) - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent">
              <title>
                {`${dayLabel(d.day)}: ${d.estimated ? "about " : ""}${d.followers.toLocaleString("en")} followers${diff ? ` (${diff > 0 ? "+" : ""}${diff.toLocaleString("en")})` : ""}`}
              </title>
            </rect>
          </g>
        );
      })}
      <polyline
        pointerEvents="none"
        points={points.map(({ i, d }) => `${x(i).toFixed(1)},${y(d.followers).toFixed(1)}`).join(" ")}
        fill="none"
        stroke="#FF4D8D"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map(({ i, d }) => (
        <circle pointerEvents="none" key={`c${d.day}`} cx={x(i)} cy={y(d.followers)} r={3.5} fill="#FF4D8D" stroke="#fff" strokeWidth={1.5} />
      ))}
    </svg>
  );
}
