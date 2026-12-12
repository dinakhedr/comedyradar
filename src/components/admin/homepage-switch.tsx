"use client";

import { useState, useTransition } from "react";
import { HomeIcon } from "@/components/icons";
import { ErrorNote } from "@/components/status-note";

/**
 * House icon that saves straight away, with no page reload (Dina, 2026-12-12).
 * Filled = on the homepage. If saving fails, the icon goes back and a short note shows.
 */
export function HomepageSwitch({
  id,
  on: initial,
  name,
  save,
  onTitle,
  offTitle,
  muted = false,
}: {
  id: string;
  on: boolean;
  name: string;
  save: (id: string, on: boolean) => Promise<boolean>;
  onTitle: string;
  offTitle: string;
  /** Dimmed even when on, e.g. a tour whose dates are all past. */
  muted?: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const flip = () => {
    const next = !on;
    setOn(next);
    setFailed(false);
    start(async () => {
      const ok = await save(id, next).catch(() => false);
      if (!ok) {
        setOn(!next);
        setFailed(true);
      }
    });
  };
  return (
    <>
      {failed && <ErrorNote className="text-xs">Not saved. Try again.</ErrorNote>}
      <button
        type="button"
        onClick={flip}
        disabled={pending}
        aria-pressed={on}
        aria-label={on ? `Take ${name} off the homepage` : `Put ${name} on the homepage`}
        title={on ? onTitle : offTitle}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button hover:bg-lavender disabled:opacity-60 ${on && !muted ? "text-radar-purple" : "text-radar-purple/45"}`}
      >
        <HomeIcon filled={on} />
      </button>
    </>
  );
}
