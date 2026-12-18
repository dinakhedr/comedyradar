import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { dropGroupNames } from "@/lib/show-display";
import { PAGE_CACHE } from "@/lib/page-cache-life";

/** Names of every published group, club and show organiser (cached with the profiles). */
async function publishedGroupNames(): Promise<string[]> {
  "use cache";
  cacheLife(PAGE_CACHE);
  cacheTag("profiles");
  const db = createPublicClient();
  if (!db) return [];
  const { data, error } = await db.from("comedy_groups").select("name").eq("status", "published").limit(5000);
  if (error) console.error("publishedGroupNames", error.message);
  return ((data ?? []) as { name: string }[]).map((g) => g.name);
}

/**
 * Show rows with the groups taken out of their lineup names, so cards and lists name
 * only comedians (Dina, 2026-12-18). Rows with no group on the bill are left as they are.
 */
export async function comediansOnly<T extends { lineup_names?: string[] | null; group_ids?: string[] | null }>(rows: T[]): Promise<T[]> {
  if (!rows.some((r) => (r.group_ids ?? []).length > 0)) return rows;
  return dropGroupNames(rows, await publishedGroupNames());
}
