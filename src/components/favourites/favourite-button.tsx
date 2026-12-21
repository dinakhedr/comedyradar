"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseIcon, HeartIcon } from "@/components/icons";
import { favKey, setFavourite, useFavourites, type FavouriteKind } from "@/lib/favourites-client";

/**
 * After signing in from the prompt, the page opens with ?fav=<kind>:<id> and saves that item.
 * A bare id (links made before groups and venues) means a comedian.
 */
export const FAV_PARAM = "fav";

const SHAPES = {
  /** Comedian, group and venue pages: a square like the Share and social buttons next to it. */
  page: {
    box: "h-11 w-11 rounded-button border-2 border-laugh-pink",
    icon: 22,
    on: "bg-laugh-pink text-white hover:bg-laugh-pink-deep",
    off: "text-laugh-pink hover:bg-laugh-pink/15",
  },
  /**
   * Cards: just the heart, no circle (Dina, 2026-12-21): white outline, filled pink once saved.
   * An invisible ring around it keeps a 44 px tap area.
   */
  card: {
    box: "h-8 w-8 rounded-full before:absolute before:-inset-1.5 before:content-['']",
    icon: 26,
    on: "text-laugh-pink hover:text-laugh-pink-deep",
    off: "text-white hover:text-laugh-pink",
  },
};

const NOUN: Record<FavouriteKind, string> = { comedian: "COMEDIANS", group: "GROUPS", venue: "VENUES" };

/**
 * Pink heart that saves a comedian, group or venue to the member's favourites (Dina, 2026-12-20: icon only).
 * Pink ring when not saved, filled pink with a white heart once saved. Visitors who are not
 * signed in get a small sign-in box instead.
 */
export function FavouriteButton({
  kind = "comedian",
  id,
  name,
  shape = "page",
  className = "",
}: {
  kind?: FavouriteKind;
  id: string;
  name: string;
  shape?: keyof typeof SHAPES;
  className?: string;
}) {
  const { status, ids } = useFavourites();
  const saved = ids.has(favKey(kind, id));
  const [prompt, setPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const autoSaved = useRef(false);

  // Back from signing in: save what the visitor tapped, then tidy the address.
  useEffect(() => {
    if (status !== "ready" || autoSaved.current) return;
    const url = new URL(window.location.href);
    const want = url.searchParams.get(FAV_PARAM);
    if (want !== favKey(kind, id) && !(kind === "comedian" && want === id)) return;
    autoSaved.current = true;
    url.searchParams.delete(FAV_PARAM);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (!saved) void setFavourite(kind, id, true).then((ok) => setNote(ok ? `${name} is in your favourites.` : ""));
  }, [status, kind, id, saved, name]);

  async function toggle() {
    if (status === "signed-out") return setPrompt(true);
    if (status !== "ready" || busy) return;
    setBusy(true);
    const on = !saved;
    const ok = await setFavourite(kind, id, on);
    setBusy(false);
    setNote(ok ? (on ? `${name} added to your favourites.` : `${name} removed from your favourites.`) : "Sorry, that didn't save. Please try again.");
  }

  const label = saved ? `Remove ${name} from favourites` : `Add ${name} to favourites`;
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        aria-label={label}
        title={saved ? "In your favourites" : "Add to favourites"}
        className={`relative z-10 inline-flex shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-spotlight-yellow ${SHAPES[shape].box} ${
          saved ? SHAPES[shape].on : SHAPES[shape].off
        } ${status === "loading" ? "opacity-70" : ""} ${className}`}
      >
        <HeartIcon size={SHAPES[shape].icon} filled={saved} />
      </button>
      <span aria-live="polite" className="sr-only">
        {note}
      </span>
      {prompt && <SignInPrompt favParam={favKey(kind, id)} noun={NOUN[kind]} name={name} onClose={() => setPrompt(false)} />}
    </>
  );
}

/** "Save your favourite comedians": sign in (comes back here and saves) or create an account. */
function SignInPrompt({ favParam, noun, name, onClose }: { favParam: string; noun: string; name: string; onClose: () => void }) {
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const back = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  back.set(FAV_PARAM, favParam);
  const next = `${path}?${back.toString()}`;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stage-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fav-prompt-title"
        className="relative flex w-full max-w-[420px] flex-col gap-3 rounded-card bg-white p-6 text-left text-radar-purple shadow-lg"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-lavender"
        >
          <CloseIcon size={20} />
        </button>
        <h2 id="fav-prompt-title" className="pr-10 font-display text-[24px] leading-tight tracking-[0.5px]">
          SAVE YOUR FAVOURITE {noun}
        </h2>
        <p className="text-base">Sign in or make a free account. {name} is saved as soon as you are in.</p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <Link
            href={`/signin?next=${encodeURIComponent(next)}`}
            className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-5 font-extrabold text-radar-purple hover:bg-radar-purple hover:text-spotlight-yellow"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex min-h-11 items-center rounded-button border-2 border-radar-purple px-5 font-extrabold hover:bg-lavender"
          >
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
