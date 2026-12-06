"use client";

import { useSyncExternalStore } from "react";
import { CheckIcon, InfoIcon } from "./my-visits-icons";
import { deviceSkipped, NO_COUNT_COOKIE, NO_COUNT_MAX_AGE } from "@/lib/no-count";
import { GA_ID } from "@/lib/analytics-events";

/** Admin Settings > My visits: the "Don't count this device" switch (a cookie in this browser). */
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function MyVisits() {
  const skipped = useSyncExternalStore(
    subscribe,
    () => deviceSkipped(document.cookie),
    () => null,
  );

  const set = (on: boolean) => {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = on
      ? `${NO_COUNT_COOKIE}=1; path=/; Max-Age=${NO_COUNT_MAX_AGE}; SameSite=Lax${secure}`
      : `${NO_COUNT_COOKIE}=; path=/; Max-Age=0; SameSite=Lax${secure}`;
    if (on && GA_ID) (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = true;
    listeners.forEach((fn) => fn());
  };

  if (skipped === null) return <div className="min-h-12" aria-hidden />;
  return (
    <div className="flex flex-wrap items-center gap-4" aria-live="polite">
      {skipped ? (
        <>
          <p className="flex items-center gap-2 font-extrabold">
            <CheckIcon />
            This device is not counted.
          </p>
          <button
            type="button"
            onClick={() => set(false)}
            className="min-h-11 rounded-button border-2 border-radar-purple bg-white px-5 font-extrabold text-radar-purple hover:bg-lavender"
          >
            Count this device again
          </button>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 font-extrabold">
            <InfoIcon />
            This device is counted.
          </p>
          <button
            type="button"
            onClick={() => set(true)}
            className="min-h-11 rounded-button bg-spotlight-yellow px-5 font-extrabold text-radar-purple hover:brightness-95"
          >
            Don&apos;t count this device
          </button>
        </>
      )}
    </div>
  );
}
