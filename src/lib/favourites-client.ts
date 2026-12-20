"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * The signed-in member's favourite comedians, kept in the browser so public pages stay
 * cached for everyone (Dina, 2026-12-20). Loaded once per page visit, shared by every heart
 * on the page (comedian page, comedian cards, top bar), and updated straight away on a tap.
 */
export type FavouritesState = {
  /** "loading" until the session and list are read; "signed-out" for visitors. */
  status: "loading" | "signed-out" | "ready";
  ids: ReadonlySet<string>;
};

const EMPTY: FavouritesState = { status: "loading", ids: new Set() };
let state: FavouritesState = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: FavouritesState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

async function load() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return set({ status: "signed-out", ids: new Set() });
  const supabase = createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return set({ status: "signed-out", ids: new Set() });
  const { data: rows, error } = await supabase.from("favourites").select("comedian_id").limit(2000);
  if (error) console.error("favourites", error.message);
  set({ status: "ready", ids: new Set((rows ?? []).map((r: { comedian_id: string }) => r.comedian_id)) });
}

export function loadFavourites(): Promise<void> {
  loading ??= load().catch(() => set({ status: "signed-out", ids: new Set() }));
  return loading;
}

/** Every heart reads the same list; the first one on the page starts loading it. */
export function useFavourites(): FavouritesState {
  useEffect(() => {
    void loadFavourites();
  }, []);
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

/** Saves or removes one comedian. Shows the change at once and puts it back if saving fails. */
export async function setFavourite(comedianId: string, on: boolean): Promise<boolean> {
  const before = state;
  const ids = new Set(before.ids);
  if (on) ids.add(comedianId);
  else ids.delete(comedianId);
  set({ status: "ready", ids });
  const supabase = createClient();
  const { error } = on
    ? await supabase.from("favourites").upsert({ comedian_id: comedianId }, { onConflict: "account_id,comedian_id", ignoreDuplicates: true })
    : await supabase.from("favourites").delete().eq("comedian_id", comedianId);
  if (error) {
    console.error("favourites", error.message);
    set(before);
    return false;
  }
  return true;
}
