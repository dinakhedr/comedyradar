"use client";

import { useRef, useState, type ReactNode } from "react";

export type HoverRow = { label: string; value: string; color: string };
export type HoverItem = { title: string; rows: HoverRow[]; note?: string };

/**
 * Wraps a server-drawn SVG chart and shows a Google Analytics style card for the
 * day under the cursor (or finger): the date, then one row per line with its
 * colour and number. `left` and `right` are the plot edges in viewBox units.
 */
export function ChartHover({
  children,
  items,
  width,
  left,
  right,
}: {
  children: ReactNode;
  items: HoverItem[];
  width: number;
  left: number;
  right: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const n = items.length;
  const from = left / width;
  const to = (width - right) / width;
  const xOf = (i: number) =>
    n <= 1 ? (from + to) / 2 : from + ((to - from) * i) / (n - 1);

  function move(clientX: number) {
    const el = box.current;
    if (!el || n === 0) return;
    const rect = el.getBoundingClientRect();
    const f = (clientX - rect.left) / rect.width;
    const i = n <= 1 ? 0 : Math.round(((f - from) / (to - from)) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  }

  const item = active === null ? null : items[active];
  const x = active === null ? 0 : xOf(active);

  return (
    <div
      ref={box}
      className="relative"
      onPointerMove={(e) => move(e.clientX)}
      onPointerDown={(e) => move(e.clientX)}
      onPointerLeave={() => setActive(null)}
    >
      {children}
      {item && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[6%] bottom-[16%] border-l-[1.5px] border-dashed border-radar-purple/50"
            style={{ left: `${x * 100}%` }}
          />
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg bg-white px-4 py-3 text-sm shadow-[0_4px_16px_rgba(43,11,79,0.18)]"
            style={
              x > 0.55
                ? { right: `calc(${(1 - x) * 100}% + 12px)` }
                : { left: `calc(${x * 100}% + 12px)` }
            }
          >
            <p className="mb-2 text-xs font-bold text-radar-purple/70">
              {item.title}
            </p>
            {item.rows.length === 0 && (
              <p className="font-bold text-radar-purple/70">No count yet</p>
            )}
            <ul className="flex flex-col gap-1.5">
              {item.rows.map((r) => (
                <li key={r.label} className="flex items-center gap-2">
                  <span
                    className="h-[3px] w-4 rounded-full"
                    style={{ background: r.color }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 font-bold">{r.label}</span>
                  <span className="pl-4 font-extrabold tabular-nums">
                    {r.value}
                  </span>
                </li>
              ))}
            </ul>
            {item.note && (
              <p className="mt-2 text-xs text-radar-purple/70">{item.note}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
