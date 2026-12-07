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

/** How long a finger must rest on a card before it lifts (phones). */
const HOLD_MS = 300;

/** pointer = pointerId for a mouse or pen, the touch identifier for a finger. */
type Pending = { id: string; touch: boolean; pointer: number; x: number; y: number; timer?: number };

type Drag = {
  id: string;
  touch: boolean;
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

  // A press on a card that may become a drag: mouse after a small move, finger after a short
  // hold (so a quick swipe still scrolls the row on phones). Fingers use touch events, because
  // only those can stop the page from scrolling once a card is lifted.
  const pending = useRef<Pending | null>(null);
  const dragging = useRef(false);
  const live = useRef({ drag, shown });
  useLayoutEffect(() => {
    live.current = { drag, shown };
  });

  function begin(id: string, touch: boolean, pointer: number, x: number, y: number) {
    const li = slots.current.get(id);
    if (!li) return;
    const r = li.getBoundingClientRect();
    dragging.current = true;
    setDrag({
      id,
      touch,
      pointer,
      offX: x - r.left,
      offY: y - r.top,
      width: r.width,
      height: r.height,
      x,
      y,
      start: live.current.shown,
    });
  }

  /** Taps on the edit and hide icons stay normal taps; the grip lifts the card at once. */
  function pressKind(target: EventTarget): "grip" | "card" | null {
    const t = target as HTMLElement;
    if (t.closest("[data-grip]")) return "grip";
    if (t.closest("a,button,input,select,textarea,label")) return null;
    return "card";
  }

  function onCardPointerDown(e: React.PointerEvent<HTMLLIElement>, id: string) {
    if (e.pointerType === "touch") return; // see onCardTouchStart
    if (saving || drag || pending.current || e.button !== 0) return;
    const kind = pressKind(e.target);
    if (!kind) return;
    e.preventDefault(); // no text selection while dragging with a mouse
    if (kind === "grip") begin(id, false, e.pointerId, e.clientX, e.clientY);
    else pending.current = { id, touch: false, pointer: e.pointerId, x: e.clientX, y: e.clientY };
  }

  function onCardTouchStart(e: React.TouchEvent<HTMLLIElement>, id: string) {
    if (saving || drag || pending.current || e.touches.length !== 1) return;
    const kind = pressKind(e.target);
    if (!kind) return;
    const f = e.changedTouches[0];
    if (kind === "grip") {
      begin(id, true, f.identifier, f.clientX, f.clientY);
      return;
    }
    const p: Pending = { id, touch: true, pointer: f.identifier, x: f.clientX, y: f.clientY };
    p.timer = window.setTimeout(() => {
      if (pending.current !== p) return;
      pending.current = null;
      begin(p.id, true, p.pointer, p.x, p.y);
      navigator.vibrate?.(15);
    }, HOLD_MS);
    pending.current = p;
  }

  // One set of window listeners follows every press and drag (mouse, pen and finger).
  useEffect(() => {
    const clearPending = () => {
      if (pending.current?.timer) clearTimeout(pending.current.timer);
      pending.current = null;
    };

    const moveTo = (x: number, y: number) => {
      const { drag: d, shown: ids } = live.current;
      if (!d) return;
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
      const next = to >= 0 && from >= 0 && to !== from ? moveItem(ids, from, to) : ids;
      if (next !== ids) {
        setOrder(next);
        live.current = { drag: d, shown: next };
      }
      setDrag({ ...d, x, y });
    };

    const finish = (cancel: boolean) => {
      const { drag: d, shown: ids } = live.current;
      if (!d) return;
      dragging.current = false;
      setDrag(null);
      if (cancel) setOrder(d.start);
      else save(ids, d.start);
    };

    // Mouse and pen.
    const pMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const p = pending.current;
      if (p && !p.touch && e.pointerId === p.pointer) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) {
          clearPending();
          begin(p.id, false, p.pointer, p.x, p.y);
        }
        return;
      }
      const d = live.current.drag;
      if (d && !d.touch && e.pointerId === d.pointer) moveTo(e.clientX, e.clientY);
    };
    const pEnd = (cancel: boolean) => (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (pending.current && !pending.current.touch && e.pointerId === pending.current.pointer) clearPending();
      const d = live.current.drag;
      if (d && !d.touch && e.pointerId === d.pointer) finish(cancel);
    };
    const pUp = pEnd(false);
    const pCancel = pEnd(true);

    // Fingers.
    const finger = (e: TouchEvent, id: number) => Array.from(e.changedTouches).find((t) => t.identifier === id);
    const tMove = (e: TouchEvent) => {
      const d = live.current.drag;
      if (d?.touch) {
        const f = finger(e, d.pointer);
        if (e.cancelable) e.preventDefault(); // keep the page still under the lifted card
        if (f) moveTo(f.clientX, f.clientY);
        return;
      }
      const p = pending.current;
      const f = p?.touch ? finger(e, p.pointer) : undefined;
      if (p && f && Math.hypot(f.clientX - p.x, f.clientY - p.y) > 10) clearPending(); // a swipe: let it scroll
    };
    const tEnd = (cancel: boolean) => (e: TouchEvent) => {
      const p = pending.current;
      if (p?.touch && finger(e, p.pointer)) clearPending();
      const d = live.current.drag;
      if (d?.touch && finger(e, d.pointer)) finish(cancel);
    };
    const tUp = tEnd(false);
    const tCancel = tEnd(true);

    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && live.current.drag) finish(true);
    };
    const box = list.current;
    const noMenu = (e: Event) => {
      if (pending.current || dragging.current) e.preventDefault();
    };

    window.addEventListener("pointermove", pMove);
    window.addEventListener("pointerup", pUp);
    window.addEventListener("pointercancel", pCancel);
    window.addEventListener("touchmove", tMove, { passive: false });
    window.addEventListener("touchend", tUp);
    window.addEventListener("touchcancel", tCancel);
    window.addEventListener("keydown", esc);
    box?.addEventListener("contextmenu", noMenu);
    return () => {
      clearPending();
      window.removeEventListener("pointermove", pMove);
      window.removeEventListener("pointerup", pUp);
      window.removeEventListener("pointercancel", pCancel);
      window.removeEventListener("touchmove", tMove);
      window.removeEventListener("touchend", tUp);
      window.removeEventListener("touchcancel", tCancel);
      window.removeEventListener("keydown", esc);
      box?.removeEventListener("contextmenu", noMenu);
    };
  }, []);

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
              title="Drag the card to change the order"
              disabled={saving && !drag}
              data-grip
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
              onPointerDown={lifted ? undefined : (e) => onCardPointerDown(e, id)}
              onTouchStart={lifted ? undefined : (e) => onCardTouchStart(e, id)}
              className={`relative flex w-64 select-none [-webkit-touch-callout:none] ${drag ? "" : "cursor-grab"} shrink-0 snap-start flex-col gap-2 rounded-button border-2 p-3 md:w-auto ${
                lifted
                  ? "border-dashed border-laugh-pink bg-laugh-pink/5"
                  : over
                    ? "border-dashed border-radar-purple/25 bg-lavender/50"
                    : "border-radar-purple/15 bg-white"
              }`}
            >
              {/* The same wrapper whether lifted or not: the element under the finger must stay
                  in the page, or the phone stops sending the drag to us. Lifted = invisible. */}
              <div className={`flex flex-1 flex-col gap-2 ${lifted ? "invisible" : ""}`} aria-hidden={lifted || undefined}>
                {card(c, i)}
              </div>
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
