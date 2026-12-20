"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * The signed-in member's favourite comedians, groups and venues, kept in the browser so public
 * pages stay cached for everyone (Dina, 2026-12-20; groups and venues 2026-12-21). Loaded once
 * per page visit, shared by every heart on the page (pages, cards, top bar), and updated
 * straight away on a tap.
 */
export type FavouriteKind = "comedian" | "group" | "venue";

const TABLES: Record<FavouriteKind, { table: string; column: string }> = {
  comedian: { table: "favourites", column: "comedian_id" },
  group: { table: "favourite_groups", column: "group_id" },
  venue: { table: "favourite_venues", column: "venue_id" },
};
const KINDS = Object.keys(TABLES) as FavouriteKind[];

/** One key per saved item: "comedian:<id>", "group:<id>" or "venue:<id>". */
export const favKey = (kind: FavouriteKind, id: string) => `${kind}:${id}`;

export type FavouritesState = {
  /** "loading" until the session and list are read; "signed-out" for visitors. */
  status: "loading" | "signed-out" | "ready";
  /** Keys made by favKey. */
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
  // Each list is read on its own, so one missing table never hides the others.
  const lists = await Promise.all(
    KINDS.map(async (kind) => {
      const { table, column } = TABLES[kind];
      const { data: rows, error } = await supabase.from(table).select(column).limit(2000);
      if (error) console.error("favourites", table, error.message);
      return ((rows ?? []) as unknown as Record<string, string>[]).map((r) => favKey(kind, r[column]));
    }),
  );
  set({ status: "ready", ids: new Set(lists.flat()) });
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

/** Saves or removes one item. Shows the change at once and puts it back if saving fails. */
export async function setFavourite(kind: FavouriteKind, id: string, on: boolean): Promise<boolean> {
  const before = state;
  const ids = new Set(before.ids);
  const key = favKey(kind, id);
  if (on) ids.add(key);
  else ids.delete(key);
  set({ status: "ready", ids });
  const supabase = createClient();
  const { table, column } = TABLES[kind];
  const { error } = on
    ? await supabase.from(table).upsert({ [column]: id } as Record<string, string> as never, { onConflict: `account_id,${column}`, ignoreDuplicates: true })
    : await supabase.from(table).delete().eq(column, id);
  if (error) {
    console.error("favourites", table, error.message);
    set(before);
    return false;
  }
  return true;
}
