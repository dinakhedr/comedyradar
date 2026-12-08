import "server-only";
import { dashboardHome } from "@/lib/account-forms";
import { countManagedVenues } from "@/lib/venue-access";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Where someone lands after signing in when no page asked for them (Dina, 8 Dec 2026):
 * members with no pages go straight to My account, so the Dashboard never flashes first.
 */
export async function homeAfterSignIn(supabase: Db): Promise<"/dashboard" | "/account"> {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return "/account";
  const [row, pages, invites, venues] = await Promise.all([
    supabase.from("accounts").select("is_super_admin, is_suspended").eq("id", id).maybeSingle(),
    supabase.rpc("my_profiles"),
    supabase.rpc("my_team_invites"),
    countManagedVenues(supabase, id),
  ]);
  const a = row.data as { is_super_admin: boolean; is_suspended: boolean } | null;
  return dashboardHome({
    profiles: (pages.data?.length ?? 0) + venues,
    invites: invites.data?.length ?? 0,
    isSuperAdmin: Boolean(a?.is_super_admin && !a?.is_suspended),
  });
}
