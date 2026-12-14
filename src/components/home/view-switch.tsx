"use client";

import { useEffect, useSyncExternalStore } from "react";
import { GridIcon, ListIcon } from "../icons";

export type HomeView = "list" | "grid";

/** Where the phone keeps the visitor's last choice. */
export const VIEW_KEY = "cr-home-view";
const EVENT = "cr-home-view";

function read(): HomeView {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Runs before the page is painted, so a visitor who picked Grid never sees the List
 * first. It sets data-view on the Coming up section, which the cards read with
 * Tailwind's group-data-[view=grid]/cu variants.
 */
export const VIEW_SCRIPT = `try{if(localStorage.getItem("${VIEW_KEY}")==="grid")document.currentScript.parentElement.dataset.view="grid"}catch(e){}`;

/**
 * List / Grid switch beside "Coming up", phones only (Dina, 2026-12-09).
 * List is the default; the phone remembers the choice for next time.
 */
export function ViewSwitch() {
  const view = useSyncExternalStore(subscribe, read, () => "list" as HomeView);

  // Keep the section in step (also after moving between filters, when the section is drawn again).
  useEffect(() => {
    const box = document.getElementById("coming-up");
    if (box) box.dataset.view = view;
  }, [view]);

  const pick = (v: HomeView) => {
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Storage blocked: nothing to remember.
    }
    window.dispatchEvent(new Event(EVENT));
  };

  const btn = (on: boolean) =>
    `flex h-9 w-10 items-center justify-center rounded-[9px] ${
      on ? "bg-spotlight-yellow text-radar-purple" : "text-lavender-text hover:text-white"
    }`;

  return (
    <div role="group" aria-label="Show the list as" className="flex shrink-0 gap-0.5 rounded-xl border-2 border-plum-line p-0.5 md:hidden">
      <button type="button" aria-label="List" aria-pressed={view === "list"} title="List" onClick={() => pick("list")} className={btn(view === "list")}>
        <ListIcon size={18} />
      </button>
      <button type="button" aria-label="Grid" aria-pressed={view === "grid"} title="Grid" onClick={() => pick("grid")} className={btn(view === "grid")}>
        <GridIcon />
      </button>
    </div>
  );
}
