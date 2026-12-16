"use client";

import { useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { CloseIcon } from "../icons";

export type DayPanelContent = { header: React.ReactNode; mover: React.ReactNode; body: React.ReactNode };

type Ctx = { open: (iso: string | null) => void; has: (iso: string) => boolean };
const DaysContext = createContext<Ctx | null>(null);

/**
 * The calendar's day panel (Dina, 2026-12-08): a drawer on the right on desktop,
 * a sheet from the bottom on phones. Every day's panel comes with the page, so a
 * click opens it at once: the address changes (?day=, shareable, Back works)
 * without asking the server again.
 */
export function CalendarDays({
  panels,
  hrefs,
  closeHref,
  children,
}: {
  panels: Record<string, DayPanelContent>;
  hrefs: Record<string, string>;
  closeHref: string;
  children: React.ReactNode;
}) {
  const params = useSearchParams();
  const day = params.get("day");
  const openDay = day && panels[day] ? day : null;

  const open = useCallback(
    (iso: string | null) => {
      const to = iso ? hrefs[iso] : closeHref;
      if (to) window.history.pushState(null, "", to);
    },
    [hrefs, closeHref],
  );
  const ctx = useMemo<Ctx>(() => ({ open, has: (iso) => iso in panels }), [open, panels]);
  const panel = openDay ? panels[openDay] : null;

  return (
    <DaysContext.Provider value={ctx}>
      {children}
      {panel && openDay && <DayDialog day={openDay} content={panel} onClose={() => open(null)} />}
    </DaysContext.Provider>
  );
}

/**
 * A day you can click: a plain link (works without JavaScript and in a new tab),
 * opened in place when the day's panel came with the page.
 */
export function DayLink({
  iso,
  href,
  className,
  label,
  children,
}: {
  iso: string;
  href: string;
  className: string;
  label?: string;
  children: React.ReactNode;
}) {
  const ctx = useContext(DaysContext);
  const picked = useSearchParams().get("day") === iso;
  return (
    <a
      href={href}
      // One address per day of every month: crawlers should not walk them (2026-12-16).
      rel="nofollow"
      aria-label={label}
      aria-current={picked ? "date" : undefined}
      data-picked={picked ? "" : undefined}
      className={className}
      onClick={(e) => {
        if (!ctx?.has(iso) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        ctx.open(iso);
      }}
    >
      {children}
    </a>
  );
}

function DayDialog({ day, content, onClose }: { day: string; content: DayPanelContent; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    // The page behind stays still while the panel is open.
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
      d?.close();
    };
  }, []);

  // A new day starts at the top of its list.
  useEffect(() => {
    list.current?.scrollTo({ top: 0 });
  }, [day]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="day-panel-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      className="m-0 mt-auto max-h-[78dvh] w-full max-w-none overflow-hidden rounded-t-[24px] border-t-2 border-plum-line bg-radar-purple p-0 text-white backdrop:bg-black/60 md:mt-0 md:ml-auto md:h-dvh md:max-h-none md:w-[440px] md:rounded-none md:border-t-0 md:border-l-2"
    >
      <div className="flex max-h-[78dvh] flex-col md:h-dvh md:max-h-none">
        <div className="flex shrink-0 flex-col gap-3.5 px-[18px] pt-3 pb-3.5 md:px-6 md:pt-6">
          <span aria-hidden="true" className="mx-auto h-1.5 w-12 rounded-full bg-plum-line md:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">{content.header}</div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-button bg-radar-plum hover:bg-plum-line"
            >
              <CloseIcon size={20} />
            </button>
          </div>
          {content.mover}
        </div>
        <div ref={list} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[18px] pb-8 md:px-6">
          {content.body}
        </div>
      </div>
    </dialog>
  );
}
