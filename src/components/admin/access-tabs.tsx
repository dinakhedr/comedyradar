"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type AccessTab = { id: string; label: string; count?: number; content: ReactNode };

/**
 * Admin > Accounts > one account: tabs inside a card (Dina, 18 Dec 2026). Used for the right-hand card,
 * Give access and Claims, beside the Current access card. A count on a tab means nothing hides behind
 * a closed tab. Also used for Dashboard > Profiles (My profiles / My claims). All panels stay in the page (hidden, not removed), so their forms keep working.
 */
export function AccessTabs({
  label,
  tabs,
  initial,
  idPrefix = "acc",
  tinted = false,
}: {
  label: string;
  tabs: AccessTab[];
  initial?: string;
  idPrefix?: string;
  /** Tabs sit on the lavender page, not in a white card: closed-tab counts turn white. */
  tinted?: boolean;
}) {
  const [tab, setTab] = useState<string>(initial && tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const id = tabs[next].id;
    setTab(id);
    refs.current[id]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-radar-purple/15">
        {tabs.map((t, i) => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${idPrefix}-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-[3px] px-4 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple ${
                on ? "border-radar-purple font-extrabold text-radar-purple" : "border-transparent font-bold text-radar-purple/70 hover:text-radar-purple"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-extrabold text-radar-purple ${
                    on ? "bg-spotlight-yellow" : tinted ? "bg-white" : "bg-lavender"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${idPrefix}-panel-${t.id}`}
          aria-labelledby={`${idPrefix}-tab-${t.id}`}
          hidden={tab !== t.id}
          tabIndex={0}
          className="flex flex-col gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple"
        >
          {t.content}
        </div>
      ))}
    </div>
  );
}
