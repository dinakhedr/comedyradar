import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/** How many venues an account manages (venue Managers have a Dashboard too). */
export async function countManagedVenues(db: Db, accountId: string): Promise<number> {
  const { count, error } = await db
    .from("profile_access")
    .select("id", { count: "exact", head: true })
    .eq("account_id", accountId)
    .eq("status", "active")
    .not("venue_id", "is", null);
  if (error) console.error("countManagedVenues", error.message);
  return count ?? 0;
}
