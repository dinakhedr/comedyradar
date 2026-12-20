import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createPublicClient } from "@/lib/supabase/public";
import { LISTING_CACHE } from "./home";

export type ClaimedKind = "comedian" | "group" | "venue";

/**
 * Pages someone already runs (Dina, 2026-12-20: no "Is this you…?" claim box on a claimed page).
 * A page counts as claimed while at least one account has active access to it: an approved claim
 * (manager or moderator) or access the super admin gave. A claim still waiting for review does not
 * count, so the box stays until the page really has a manager. Removing the last person brings the
 * box back.
 *
 * Access rows are private (RLS), so they are read with the secret key on the server; only page ids
 * leave this function. Without the key, the public verified switch stands in (approving a claim
 * verifies the page).
 */
export async function getClaimedPages(): Promise<string[]> {
  "use cache";
  cacheLife(LISTING_CACHE);
  cacheTag("profiles");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) {
    const db = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db
      .from("profile_access")
      .select("comedian_id, group_id, venue_id")
      .eq("status", "active")
      .range(0, 9999);
    if (!error) {
      const keys = new Set<string>();
      for (const r of (data ?? []) as { comedian_id: string | null; group_id: string | null; venue_id: string | null }[]) {
        if (r.comedian_id) keys.add(`comedian:${r.comedian_id}`);
        if (r.group_id) keys.add(`group:${r.group_id}`);
        if (r.venue_id) keys.add(`venue:${r.venue_id}`);
      }
      return [...keys];
    }
    console.error("getClaimedPages", error.message);
  }
  return verifiedFallback();
}

async function verifiedFallback(): Promise<string[]> {
  const db = createPublicClient();
  if (!db) return [];
  const [comedians, groups, venues] = await Promise.all([
    db.from("comedians").select("id").eq("verified", true).limit(2000),
    db.from("comedy_groups").select("id").eq("verified", true).limit(2000),
    db.from("venues").select("id").eq("verified", true).limit(2000),
  ]);
  const ids = (r: { data: unknown }) => ((r.data ?? []) as { id: string }[]).map((x) => x.id);
  return [
    ...ids(comedians).map((id) => `comedian:${id}`),
    ...ids(groups).map((id) => `group:${id}`),
    ...(venues.error ? [] : ids(venues).map((id) => `venue:${id}`)),
  ];
}

/** True when the page already has someone running it. */
export async function isClaimedPage(kind: ClaimedKind, id: string): Promise<boolean> {
  return (await getClaimedPages()).includes(`${kind}:${id}`);
}
