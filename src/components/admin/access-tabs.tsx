"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type AccessTab = "current" | "give" | "claims";

const TABS: { id: AccessTab; label: string }[] = [
  { id: "current", label: "Current access" },
  { id: "give", label: "Give access" },
  { id: "claims", label: "Claims" },
];

/**
 * Admin > Accounts > one account: "Pages and access" as one card with three tabs (Dina, 18 Dec 2026,
 * Option B). Current access, Give access and Claims are three different jobs, so only one shows at a
 * time. The counts on Current access and Claims mean nothing hides behind a closed tab. All three
 * panels stay in the page (hidden, not removed), so their forms keep working.
 */
export function AccessTabs({
  initial = "current",
  counts,
  current,
  give,
  claims,
}: {
  initial?: AccessTab;
  counts: { current: number; claims: number };
  current: ReactNode;
  give: ReactNode;
  claims: ReactNode;
}) {
  const [tab, setTab] = useState<AccessTab>(initial);
  const refs = useRef<Record<AccessTab, HTMLButtonElement | null>>({ current: null, give: null, claims: null });
  const panels: Record<AccessTab, ReactNode> = { current, give, claims };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const id = TABS[next].id;
    setTab(id);
    refs.current[id]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Pages and access" className="flex flex-wrap gap-1 border-b border-radar-purple/15">
        {TABS.map((t, i) => {
          const on = tab === t.id;
          const count = t.id === "current" ? counts.current : t.id === "claims" ? counts.claims : null;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`acc-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`acc-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-[3px] px-4 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple ${
                on ? "border-radar-purple font-extrabold text-radar-purple" : "border-transparent font-bold text-radar-purple/70 hover:text-radar-purple"
              }`}
            >
              {t.label}
              {count !== null && (
                <span
                  className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-extrabold text-radar-purple ${
                    on ? "bg-spotlight-yellow" : "bg-lavender"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {TABS.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`acc-panel-${t.id}`}
          aria-labelledby={`acc-tab-${t.id}`}
          hidden={tab !== t.id}
          tabIndex={0}
          className="flex flex-col gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple"
        >
          {panels[t.id]}
        </div>
      ))}
    </div>
  );
}
