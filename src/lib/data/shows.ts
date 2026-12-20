import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import {
  ilikeTerm,
  LANGUAGE_OPTIONS,
  SHOWS_PER_PAGE,
  showsWindow,
  trendingSort,
  type ShowsFilters,
} from "@/lib/shows-filters";
import { LISTING_CACHE, SHOW_COLUMNS } from "./home";
import { comediansOnly } from "./group-names";
import type { ShowRow } from "./types";

export type ShowsPage = { shows: ShowRow[]; total: number };
export type PerformerOption = { kind: "comedian" | "group"; name: string; slug: string };

/** Trending is sorted here, not in the database, so it reads at most this many shows. */
const TRENDING_LIMIT = 500;
/** Most shows read for one calendar month. */
const CALENDAR_LIMIT = 1000;

type Db = NonNullable<ReturnType<typeof createPublicClient>>;

/**
 * The shows query with every All shows filter applied (no order or paging), or
 * null when the picked performer does not exist. Upcoming shows by default;
 * past shows when `f.past` (Dina, 2026-12-09); `allowPast` lets the calendar
 * read a whole month, past days included.
 */
async function filteredShows(db: Db, f: ShowsFilters, { allowPast = false }: { allowPast?: boolean } = {}) {
  // Performer filter: a comedian's own shows plus the shows of their current groups.
  let performer: string | null = null;
  if (f.comedian) {
    const { data } = await db
      .from("comedians")
      .select("id, group_members(group_id, left_on)")
      .eq("slug", f.comedian)
      .eq("status", "published")
      .maybeSingle();
    if (!data) return null;
    const groups = ((data.group_members ?? []) as { group_id: string; left_on: string | null }[])
      .filter((m) => !m.left_on)
      .map((m) => m.group_id);
    performer = [`comedian_ids.cs.{${data.id}}`, groups.length ? `group_ids.ov.{${groups.join(",")}}` : null]
      .filter(Boolean)
      .join(",");
  } else if (f.group) {
    const { data } = await db.from("comedy_groups").select("id").eq("slug", f.group).eq("status", "published").maybeSingle();
    if (!data) return null;
    performer = `group_ids.cs.{${data.id}}`;
  }

  const now = new Date();
  let q;
  if (f.past) {
    // Past shows: every date before now (the When filter is not used).
    q = db.from("v_public_shows").select(SHOW_COLUMNS, { count: "exact" }).lt("starts_at", now.toISOString());
  } else {
    const { from, to } = showsWindow(f, now, { allowPast });
    q = db
      .from(allowPast ? "v_public_shows" : "v_upcoming_shows")
      .select(SHOW_COLUMNS, { count: "exact" })
      .gte("starts_at", from.toISOString());
    if (to) q = q.lt("starts_at", to.toISOString());
  }
  if (f.zone !== "all") q = q.eq("zone", f.zone);
  if (f.country) q = q.eq("country_code", f.country);
  if (f.city) q = q.eq("city_slug", f.city);
  if (f.type !== "all") q = q.eq("headliner_type", f.type);
  if (f.lang) q = q.ilike("language", LANGUAGE_OPTIONS.find((o) => o.value === f.lang)!.label);
  if (f.hideSoldOut && !f.past) q = q.eq("status", "published");
  const term = ilikeTerm(f.q);
  const search = term
    ? ["title", "headliner_name", "venue_name", "city_name"].map((c) => `${c}.ilike.${term}`).join(",")
    : null;
  // Only one or() filter per request: when both are set, wrap them in one and().
  if (performer && search) q = q.or(`and(or(${performer}),or(${search}))`);
  else if (performer || search) q = q.or((performer ?? search)!);
  // Wrapped: a query builder is awaitable, so returning it bare would run it.
  return { q };
}

/** One page of the All shows list for the given filters (spec 7.1). */
export async function getShowsPage(f: ShowsFilters): Promise<ShowsPage> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "profiles");
  const db = createPublicClient();
  if (!db) return { shows: [], total: 0 };
  const found = await filteredShows(db, f);
  if (!found) return { shows: [], total: 0 };
  let q = found.q;

  const offset = (f.page - 1) * SHOWS_PER_PAGE;
  if (f.past) {
    // Past shows: newest first (Dina, 2026-12-09).
    const { data, error, count } = await q.order("starts_at", { ascending: false }).range(offset, offset + SHOWS_PER_PAGE - 1);
    if (error) console.error("getShowsPage past", error.message);
    return { shows: (await comediansOnly((data ?? []) as unknown as ShowRow[])), total: count ?? 0 };
  }
  if (f.sort === "trending") {
    const { data, error, count } = await q.order("starts_at").limit(TRENDING_LIMIT);
    if (error) console.error("getShowsPage", error.message);
    const all = trendingSort((await comediansOnly((data ?? []) as unknown as ShowRow[])));
    return { shows: all.slice(offset, offset + SHOWS_PER_PAGE), total: Math.min(count ?? all.length, all.length) };
  }

  q = f.sort === "new" ? q.order("created_at", { ascending: false }).order("starts_at") : q.order("starts_at");
  const { data, error, count } = await q.range(offset, offset + SHOWS_PER_PAGE - 1);
  if (error) console.error("getShowsPage", error.message);
  return { shows: (await comediansOnly((data ?? []) as unknown as ShowRow[])), total: count ?? 0 };
}

/** Every show of a calendar month (Pick dates filter = the whole month), soonest first, past days included. */
export async function getCalendarShows(f: ShowsFilters): Promise<ShowRow[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "profiles");
  const db = createPublicClient();
  if (!db) return [];
  const found = await filteredShows(db, f, { allowPast: true });
  if (!found) return [];
  const { data, error } = await found.q.order("starts_at").limit(CALENDAR_LIMIT);
  if (error) console.error("getCalendarShows", error.message);
  return (await comediansOnly((data ?? []) as unknown as ShowRow[]));
}

/** The start of the first published show (the calendar's ‹ arrow stops at its month), or null. */
export async function getFirstShowAt(): Promise<string | null> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  if (!db) return null;
  const { data, error } = await db
    .from("shows")
    .select("starts_at")
    .in("status", ["published", "sold_out"])
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  if (error) console.error("getFirstShowAt", error.message);
  return (data as { starts_at: string } | null)?.starts_at ?? null;
}

/** All upcoming shows in every zone (the title line "[N] upcoming shows"). */
export async function countUpcomingShows(): Promise<number> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows");
  const db = createPublicClient();
  if (!db) return 0;
  const { count } = await db.from("v_upcoming_shows").select("id", { count: "exact", head: true });
  return count ?? 0;
}

/** Comedians and groups with upcoming shows, A–Z, for the Performer dropdown. */
export async function getPerformerOptions(): Promise<PerformerOption[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("shows", "profiles");
  const db = createPublicClient();
  if (!db) return [];
  const { data } = await db.from("v_upcoming_shows").select("comedian_ids, group_ids").limit(1000);
  const rows = (data ?? []) as { comedian_ids: string[] | null; group_ids: string[] | null }[];
  const comedianIds = [...new Set(rows.flatMap((r) => r.comedian_ids ?? []))];
  const groupIds = [...new Set(rows.flatMap((r) => r.group_ids ?? []))];
  const [comedians, groups] = await Promise.all([
    comedianIds.length
      ? db.from("comedians").select("name, slug").in("id", comedianIds).eq("status", "published")
      : Promise.resolve({ data: [] }),
    groupIds.length
      ? db.from("comedy_groups").select("name, slug").in("id", groupIds).eq("status", "published")
      : Promise.resolve({ data: [] }),
  ]);
  return [
    ...((comedians.data ?? []) as { name: string; slug: string }[]).map((c) => ({ kind: "comedian" as const, ...c })),
    ...((groups.data ?? []) as { name: string; slug: string }[]).map((g) => ({ kind: "group" as const, ...g })),
  ].sort((a, b) => a.name.localeCompare(b.name));
}
