import "server-only";
import { cache } from "react";
import type { ClaimKind } from "@/lib/profile-forms";
import { createClient } from "@/lib/supabase/server";
import { byCountryName } from "@/lib/countries";
import { groupKind, type GroupKind } from "@/lib/group-kind";
import { requireAccount } from "./dashboard";

/** Data for "Create or claim a profile" (spec 11.3). Runs as the signed-in account. */

export type Country = { id: string; name: string };

/** Countries for the "Home country" menu (empty until the super admin adds them). */
export async function getCountries(): Promise<Country[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("countries").select("id, code, name").limit(300);
  return ((data ?? []) as (Country & { code: string })[]).sort(byCountryName).map(({ id, name }) => ({ id, name }));
}

export type ClaimTarget = {
  kind: ClaimKind;
  id: string;
  name: string;
  slug: string;
  photo_url: string | null;
  /** Group, club or organiser (null for comedians). */
  group_kind: GroupKind | null;
  /** City of a venue (null for comedians and groups). */
  place: string | null;
  has_admin: boolean;
};

const CLAIM_SOURCES: Record<ClaimKind, { table: string; cols: string }> = {
  comedian: { table: "comedians", cols: "id, name, slug, photo_url" },
  group: { table: "comedy_groups", cols: "id, name, slug, photo_url, is_club, is_organiser" },
  venue: { table: "venues", cols: "id, name, slug, photo_url:logo_url, cities(name)" },
};

/** A published page to claim (comedian, group or venue), by its page address. */
export async function getClaimTarget(kind: ClaimKind, slug: string): Promise<ClaimTarget | null> {
  await requireAccount();
  const supabase = await createClient();
  const { table, cols } = CLAIM_SOURCES[kind];
  const { data } = await supabase.from(table).select(cols).eq("slug", slug).eq("status", "published").maybeSingle();
  if (!data) return null;
  const { is_club, is_organiser, cities, ...row } = data as unknown as Omit<ClaimTarget, "kind" | "has_admin" | "group_kind" | "place"> & {
    is_club?: boolean;
    is_organiser?: boolean;
    cities?: { name: string } | null;
  };
  const { data: found } = await supabase.rpc("find_profiles", { q: row.name });
  const match = ((found ?? []) as { id: string; has_admin: boolean }[]).find((p) => p.id === row.id);
  return {
    ...row,
    kind,
    group_kind: kind === "group" ? groupKind({ is_club, is_organiser }) : null,
    place: cities?.name ?? null,
    has_admin: match?.has_admin ?? false,
  };
}

export type MyClaim = {
  id: string;
  kind: ClaimKind;
  profile_name: string;
  profile_slug: string | null;
  photo_url: string | null;
  /** Group, club or organiser (null for comedians). */
  group_kind: GroupKind | null;
  proof_method: string;
  proof_value: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  confirmed: boolean;
  confirm_token: string | null;
  decision_reason: string | null;
  created_at: string;
};

/** The account's own claims, newest first. */
export const getMyClaims = cache(async (): Promise<MyClaim[]> => {
  const account = await requireAccount();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("access_requests")
    .select(
      "id, comedian_id, venue_id, proof_method, proof_value, status, confirmed_at, confirm_token, decision_reason, created_at, " +
        "comedians(name, slug, photo_url), comedy_groups(name, slug, photo_url, is_club, is_organiser), venues(name, slug, photo_url:logo_url)",
    )
    .eq("account_id", account.id)
    .eq("type", "claim")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) console.error("getMyClaims", error.message);
  type Raw = Omit<MyClaim, "kind" | "profile_name" | "profile_slug" | "confirmed"> & {
    comedian_id: string | null;
    venue_id: string | null;
    confirmed_at: string | null;
    comedians: { name: string; slug: string; photo_url: string | null } | null;
    comedy_groups: { name: string; slug: string; photo_url: string | null; is_club: boolean | null; is_organiser: boolean | null } | null;
    venues: { name: string; slug: string; photo_url: string | null } | null;
  };
  return ((data ?? []) as unknown as Raw[]).map((r) => {
    const p = r.comedians ?? r.comedy_groups ?? r.venues;
    return {
      id: r.id,
      kind: r.comedian_id ? "comedian" : r.venue_id ? "venue" : "group",
      profile_name: p?.name ?? "A profile",
      profile_slug: p?.slug ?? null,
      photo_url: p?.photo_url ?? null,
      group_kind: r.comedy_groups ? groupKind(r.comedy_groups) : null,
      proof_method: r.proof_method,
      proof_value: r.proof_value,
      status: r.status,
      confirmed: !!r.confirmed_at,
      confirm_token: r.confirm_token,
      decision_reason: r.decision_reason,
      created_at: r.created_at,
    };
  });
});
