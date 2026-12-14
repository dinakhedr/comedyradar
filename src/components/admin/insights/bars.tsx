import { share } from "@/lib/insights";

export type Bar = { label: React.ReactNode; value: number; extra?: string };

/**
 * A short ranked list with a bar and a percentage of the total for each row.
 * It also renders the plain number, shown instead of the % while the
 * "Show numbers" switch (#show-counts, counts-switch.tsx) inside a surrounding
 * `group` is ticked. CSS only; pages without the switch always show %.
 */
export function Bars({
  rows,
  total,
  tone = "plum",
  empty,
}: {
  rows: Bar[];
  total: number;
  tone?: "plum" | "pink";
  empty: string;
}) {
  if (rows.length === 0 || total <= 0) return <p className="text-sm text-radar-purple/75">{empty}</p>;
  const top = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={i} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm font-bold">
          <span className="truncate">{r.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-lavender" title={`${r.value.toLocaleString("en")} views${r.extra ? ` · ${r.extra}` : ""}`}>
            <span
              className={`block h-full rounded-full ${tone === "pink" ? "bg-laugh-pink" : "bg-radar-plum"}`}
              style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }}
            />
          </span>
          <span className="text-right font-extrabold">
            <span className="group-has-[#show-counts:checked]:hidden">{share(r.value, total)}%</span>
            <span className="hidden group-has-[#show-counts:checked]:inline">{r.value.toLocaleString("en")}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
