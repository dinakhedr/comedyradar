"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { reorderPlacements } from "@/app/actions/admin-spotlight";
import { GripIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { moveItem, nearestSlot, sameOrder } from "@/lib/reorder";

export type LiveCard = {
  id: string;
  title: string;
  /** Tags after the number (Free / Paid). */
  tags: ReactNode;
  /** Everything under the top row: title, performer, dates, edit and hide icons. */
  body: ReactNode;
};

type Drag = {
  id: string;
  pointer: number;
  /** Where the grip was grabbed inside the card, so the card does not jump. */
  offX: number;
  offY: number;
  width: number;
  height: number;
  x: number;
  y: number;
  start: string[];
};

/**
 * Admin > Spotlight "Live now": drag a card by its six-dot grip to change the
 * homepage carousel order (mouse, pen and touch via pointer events). The grip
 * also works with the keyboard: arrow keys move the card one place.
 * The new order saves by itself when the card is dropped.
 */
export function SpotlightLiveCards({
  cards,
  slides,
  waitingTag,
}: {
  cards: LiveCard[];
  slides: number;
  waitingTag: ReactNode;
}) {
  const serverIds = cards.map((c) => c.id);
  const serverKey = serverIds.join(",");
  const [order, setOrder] = useState<string[]>(serverIds);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string; n: number } | null>(null);
  const [saving, startSaving] = useTransition();
  const slots = useRef(new Map<string, HTMLLIElement>());
  const list = useRef<HTMLOListElement>(null);
  const grips = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<string | null>(null);

  // New data from the server (after a save, an edit, a hide): take its order.
  const [seenKey, setSeenKey] = useState(serverKey);
  if (serverKey !== seenKey && !drag) {
    setSeenKey(serverKey);
    setOrder(serverIds);
  }

  useEffect(() => {
    if (focusAfter.current) {
      grips.current.get(focusAfter.current)?.focus();
      focusAfter.current = null;
    }
  }, [order]);

  const byId = new Map(cards.map((c) => [c.id, c]));
  const shown = order.filter((id) => byId.has(id));

  function save(next: string[], before: string[]) {
    if (sameOrder(next, before)) return;
    startSaving(async () => {
      let r: "ok" | "stale" | "error" = "error";
      try {
        r = await reorderPlacements(next);
      } catch {
        r = "error";
      }
      if (r === "ok") {
        setNote((n) => ({ ok: true, text: "Order saved.", n: (n?.n ?? 0) + 1 }));
      } else {
        setOrder(before);
        setNote((n) => ({
          ok: false,
          text:
            r === "stale"
              ? "The live list changed. Refresh the page and try again."
              : "Could not save the new order. Please try again.",
          n: (n?.n ?? 0) + 1,
        }));
      }
    });
  }

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (saving || (e.pointerType === "mouse" && e.button !== 0)) return;
    const li = slots.current.get(id);
    if (!li) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    setDrag({
      id,
      pointer: e.pointerId,
      offX: e.clientX - r.left,
      offY: e.clientY - r.top,
      width: r.width,
      height: r.height,
      x: e.clientX,
      y: e.clientY,
      start: shown,
    });
  }

  // Follow the pointer on the whole window: the grip itself is hidden while its card is lifted.
  const live = useRef({ drag, shown });
  useLayoutEffect(() => {
    live.current = { drag, shown };
  });
  const dragId = drag?.id ?? null;
  useEffect(() => {
    if (!dragId) return;
    const move = (e: PointerEvent) => {
      const { drag: d, shown: ids } = live.current;
      if (!d || e.pointerId !== d.pointer) return;
      e.preventDefault();
      const { clientX: x, clientY: y } = e;
      // On phones the row scrolls sideways: scroll it when the card nears an edge.
      const box = list.current;
      if (box && box.scrollWidth > box.clientWidth) {
        const b = box.getBoundingClientRect();
        if (x < b.left + 48) box.scrollLeft -= 16;
        else if (x > b.right - 48) box.scrollLeft += 16;
      }
      const boxes = ids.map((id) => {
        const r = slots.current.get(id)?.getBoundingClientRect();
        return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 };
      });
      const to = nearestSlot(boxes, x, y);
      const from = ids.indexOf(d.id);
      if (to >= 0 && from >= 0 && to !== from) setOrder(moveItem(ids, from, to));
      setDrag({ ...d, x, y });
    };
    const end = (cancel: boolean) => (e: PointerEvent) => {
      const { drag: d, shown: ids } = live.current;
      if (!d || e.pointerId !== d.pointer) return;
      setDrag(null);
      focusAfter.current = d.id;
      if (cancel) setOrder(d.start);
      else save(ids, d.start);
    };
    const up = end(false);
    const cancel = end(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const d = live.current.drag;
      if (!d) return;
      setDrag(null);
      setOrder(d.start);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", esc);
    };
  }, [dragId]);

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, id: string) {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step || saving) return;
    e.preventDefault();
    const from = shown.indexOf(id);
    const to = from + step;
    if (to < 0 || to >= shown.length) return;
    const next = moveItem(shown, from, to);
    focusAfter.current = id;
    setOrder(next);
    save(next, shown);
  }

  function card(c: LiveCard, i: number, ghost = false) {
    const over = i >= slides;
    return (
      <>
        <p className="flex items-center gap-2">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${over ? "bg-radar-purple/20 text-radar-purple" : "bg-stage-black text-white"}`}
          >
            {i + 1}
          </span>
          {c.tags}
          {over && waitingTag}
          {ghost ? (
            <span className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-button bg-lavender text-radar-purple">
              <GripIcon />
            </span>
          ) : (
            <button
              type="button"
              ref={(el) => {
                if (el) grips.current.set(c.id, el);
                else grips.current.delete(c.id);
              }}
              className={`-my-1 -mr-1 ml-auto inline-flex h-11 w-11 shrink-0 touch-none items-center justify-center rounded-button text-radar-purple select-none hover:bg-lavender focus-visible:bg-lavender disabled:opacity-40 ${drag ? "cursor-grabbing" : "cursor-grab"}`}
              aria-label={`Move ${c.title}. Position ${i + 1} of ${shown.length}. Drag, or use the arrow keys.`}
              title="Drag to change the order"
              disabled={saving && !drag}
              onPointerDown={(e) => onPointerDown(e, c.id)}
              onKeyDown={(e) => onKeyDown(e, c.id)}
            >
              <GripIcon />
            </button>
          )}
        </p>
        {c.body}
      </>
    );
  }

  const dragged = drag ? byId.get(drag.id) : undefined;

  return (
    <>
      <ol
        ref={list}
        className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 xl:grid-cols-5"
      >
        {shown.map((id, i) => {
          const c = byId.get(id)!;
          const lifted = drag?.id === id;
          const over = i >= slides;
          return (
            <li
              key={id}
              ref={(el) => {
                if (el) slots.current.set(id, el);
                else slots.current.delete(id);
              }}
              className={`relative flex w-64 shrink-0 snap-start flex-col gap-2 rounded-button border-2 p-3 md:w-auto ${
                lifted
                  ? "border-dashed border-laugh-pink bg-laugh-pink/5"
                  : over
                    ? "border-dashed border-radar-purple/25 bg-lavender/50"
                    : "border-radar-purple/15 bg-white"
              }`}
            >
              {lifted ? (
                // Same card, kept in place but invisible: the grip under the finger must stay
                // mounted, or phones cancel the touch drag.
                <div className="invisible flex flex-col gap-2" aria-hidden>
                  {card(c, i)}
                </div>
              ) : (
                card(c, i)
              )}
              {lifted && (
                <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-laugh-pink">
                  Drop here
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {drag && dragged && (
        <div
          aria-hidden
          inert
          className="pointer-events-none fixed z-50 flex -rotate-2 flex-col gap-2 rounded-button border-2 border-radar-purple bg-white p-3 shadow-[0_14px_30px_rgba(43,11,79,0.28)]"
          style={{
            left: drag.x - drag.offX,
            top: drag.y - drag.offY,
            width: drag.width,
          }}
        >
          {card(dragged, shown.indexOf(drag.id), true)}
        </div>
      )}
      <div aria-live="polite" className="min-h-6 text-sm">
        {saving ? (
          <p className="font-bold text-radar-purple/75">Saving the new order…</p>
        ) : note ? (
          note.ok ? (
            <SuccessNote key={note.n} className="text-sm">
              {note.text}
            </SuccessNote>
          ) : (
            <ErrorNote key={note.n} className="text-sm">
              {note.text}
            </ErrorNote>
          )
        ) : null}
      </div>
    </>
  );
}
