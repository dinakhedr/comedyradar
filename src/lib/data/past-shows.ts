import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE, SHOW_COLUMNS } from "./home";
import { comediansOnly } from "./group-names";
import type { ShowRow } from "./types";

/** Past shows on a comedian, group or venue page: 4 at first, up to this many after "Show more past shows". */
export const PAST_PREVIEW = 4;
export const PAST_ALL = 60;

export type PastFor =
  /** A comedian's own shows plus the shows of their current groups (like the upcoming list). */
  | { kind: "comedian"; id: string; groupIds: string[] }
  | { kind: "group"; id: string }
  | { kind: "venue"; slug: string };

export type PastShows = { shows: ShowRow[]; total: number };

/** The page's "?past=all" (Show more past shows) is on. */
export function wantsAllPast(raw: Record<string, string | string[] | undefined>): boolean {
  const v = Array.isArray(raw.past) ? raw.past[0] : raw.past;
  return v === "all";
}

/**
 * Past shows of a comedian, group or venue, newest first (Dina, 2026-12-09), and how
 * many there are in all. Shows that have started count as past.
 */
export async function getPastShows(of: PastFor, all: boolean): Promise<PastShows> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "profiles");
  const db = createPublicClient();
  if (!db) return { shows: [], total: 0 };
  let q = db.from("v_public_shows").select(SHOW_COLUMNS, { count: "exact" }).lt("starts_at", new Date().toISOString());
  if (of.kind === "comedian") {
    const filters = [`comedian_ids.cs.{${of.id}}`, of.groupIds.length ? `group_ids.ov.{${of.groupIds.join(",")}}` : null];
    q = q.or(filters.filter(Boolean).join(","));
  } else if (of.kind === "group") {
    q = q.contains("group_ids", [of.id]);
  } else {
    q = q.eq("venue_slug", of.slug);
  }
  const { data, error, count } = await q.order("starts_at", { ascending: false }).limit(all ? PAST_ALL : PAST_PREVIEW);
  if (error) console.error("getPastShows", error.message);
  return { shows: (await comediansOnly((data ?? []) as unknown as ShowRow[])), total: count ?? 0 };
}
