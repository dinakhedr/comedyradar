"use client";

import { useState, useTransition } from "react";
import { setShowWhatsOn } from "@/app/actions/admin-shows";
import { SparkleIcon } from "@/components/icons";
import { ErrorNote } from "@/components/status-note";

/**
 * Sparkle icon: puts a show in Featured on What's on, or takes it off (Dina, 2026-12-20).
 * Saves straight away with no page reload, like the house icon. Filled = featured.
 * If saving fails, the icon goes back and a short note shows.
 */
export function WhatsOnSwitch({ id, on: initial, name }: { id: string; on: boolean; name: string }) {
  const [on, setOn] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const flip = () => {
    const next = !on;
    setOn(next);
    setFailed(false);
    start(async () => {
      const ok = await setShowWhatsOn(id, next).catch(() => false);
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
        aria-label={on ? `Take ${name} off Featured on What's on` : `Put ${name} in Featured on What's on`}
        title={on ? "Featured on What's on. Click to take it off" : "Not in Featured on What's on. Click to add it"}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button hover:bg-lavender disabled:opacity-60 ${on ? "text-radar-purple" : "text-radar-purple/45"}`}
      >
        <SparkleIcon filled={on} />
      </button>
    </>
  );
}
