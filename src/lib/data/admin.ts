import "server-only";
import type { GoogleStatus } from "@/lib/google-search";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { byCountryName } from "@/lib/countries";
import { requireAccount } from "./dashboard";
import type { SiteError } from "@/lib/site-errors";
import { placementPerformer, type PlacementAct, type PlacementPerformer } from "@/lib/admin-spotlight";
import { TOUR_POST_SELECT, toTourPost, type RawTourPost, type TourPost } from "@/lib/social/tour-post";
import { PUBLIC_STATUSES, SHOW_POST_SELECT, toShowPost, type RawShowPost, type ShowPost } from "@/lib/social/show-post";

/**
 * Super admin panel access (spec 11.5): accounts.is_super_admin and 2-step
 * verification. Anyone else gets "page not found", so the panel stays hidden.
 * The database checks the same thing (private.is_super_admin needs aal2).
 */
export const requireSuperAdmin = cache(async () => {
  const account = await requireAccount();
  if (!account.is_super_admin || account.is_suspended) notFound();
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel !== "aal2") redirect("/admin/two-step");
  return account;
});

/** True when the signed-in account is the super admin with 2-step done. Never redirects (for server actions). */
export const isSuperAdminNow = cache(async (): Promise<boolean> => {
  const account = await requireAccount();
  if (!account.is_super_admin || account.is_suspended) return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel === "aal2";
});

/** For the 2-step page: a super admin, signed in, any level. */
export const requireSuperAdminAccount = cache(async () => {
  const account = await requireAccount();
  if (!account.is_super_admin || account.is_suspended) notFound();
  return account;
});

export type QueueItem = {
  type: "claims" | "profiles" | "shows" | "venues" | "names";
  count: number;
  oldest: string | null;
};

export type AdminOverview = {
  upcoming_shows: number;
  active_tours: number;
  profiles: number;
  profiles_verified: number;
  profiles_no_admin: number;
  creator_accounts: number;
  views_30: number;
  clicks_30: number;
  subscribers: number;
  spotlight_clicks_30: number;
  queue: QueueItem[];
  no_ticket_soon: { title: string; slug: string; starts_at: string }[];
  no_ticket_soon_count: number;
  seeded_no_admin: { name: string; slug: string }[];
  /** How many slides the homepage Spotlight shows (Settings > Homepage). */
  spotlight_slides?: number;
  spotlight_now: {
    title: string;
    slug: string;
    is_paid: boolean;
    ends_at: string;
  }[];
  recent_activity: {
    who: string;
    action: string;
    entity_type: string;
    at: string;
  }[];
  new_accounts_7: number;
  claims_approved_7: number;
};

export async function getAdminOverview(): Promise<AdminOverview | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) console.error("admin_overview", error.message);
  return (data ?? null) as AdminOverview | null;
}

export type TicketSiteClicks = { site: string; clicks: number; shows: number };

/** Ticket clicks by site for some dates (Insights): every site, plus clicks with no site, adding up to `total`. */
export type TicketSitesRange = { total: number; unrecorded: number; sites: TicketSiteClicks[] };

export async function getAdminTicketSitesRange(from: string, to: string): Promise<TicketSitesRange | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_ticket_sites_range", { p_from: from, p_to: to });
  if (error) console.error("admin_ticket_sites_range", error.message);
  return (data ?? null) as TicketSitesRange | null;
}

/** Admin Overview numbers: "Right now" (dates ignored) and "In this period" (from–to, Cairo days). */
export type OverviewNumbers = {
  upcoming_shows: number;
  upcoming_7: number;
  active_tours: number;
  comedians: number;
  comedians_verified: number;
  groups: number;
  clubs: number;
  organisers: number;
  venues: number;
  venue_cities: number;
  accounts: { total: number; members: number; moderators: number; managers: number };
  followers: number | null;
  followers_week: number | null;
  people: number;
  views: number;
  clicks: number;
  spotlight_clicks: number;
  spotlight_clicks_total: number;
  spotlight_daily_since: string;
  followers_end: number | null;
  followers_start: number | null;
  new_accounts: number;
};

export async function getOverviewNumbers(from: string, to: string): Promise<OverviewNumbers | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview_numbers", { p_from: from, p_to: to });
  if (error) console.error("admin_overview_numbers", error.message);
  return (data ?? null) as OverviewNumbers | null;
}

/** The Overview "Listings" cards: counts for the chosen dates, or the whole site without dates. */
export type OverviewListings = {
  shows: number;
  shows_upcoming: number;
  tours: number;
  tours_active: number;
  comedians: number;
  comedians_total: number;
  verified: number;
  groups: number;
  groups_total: number;
  clubs: number;
  organisers: number;
  venues: number;
  venues_total: number;
  cities: number;
};

export async function getOverviewListings(range: { from: string; to: string } | null): Promise<OverviewListings | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview_listings", { p_from: range?.from ?? null, p_to: range?.to ?? null });
  if (error) console.error("admin_overview_listings", error.message);
  return (data ?? null) as OverviewListings | null;
}

type AttentionList<T> = { count: number; items: T[] };
/** Admin Overview "Needs attention" cards. */
export type Attention = {
  queue: QueueItem[];
  no_ticket: AttentionList<{ id: string; title: string; starts_at: string }>;
  no_poster: AttentionList<{ id: string; title: string; starts_at: string }>;
  spotlight_slides: number;
  spotlight_live: number;
  spotlight_ending: { title: string; ends_at: string }[];
  messages: AttentionList<{ name: string | null; topic: string | null; created_at: string }>;
  no_manager: AttentionList<{ id: string; name: string; slug: string }>;
  errors: { count: number; times: number };
  tours_done: AttentionList<{ id: string; name: string; last: string | null }>;
  instagram: { ok: boolean; checked_at: string; message: string | null; token_ends: string | null } | null;
};

/** The Instagram schedule, Google and storage facts behind the last Needs attention cards. */
export type SiteHealth = { instagram_auto_at: string | null; google: GoogleStatus | null; db_bytes: number; file_bytes: number };

export async function getSiteHealth(): Promise<SiteHealth | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_site_health");
  if (error) console.error("admin_site_health", error.message);
  return (data ?? null) as SiteHealth | null;
}

export async function getAttention(): Promise<Attention | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_attention");
  if (error) console.error("admin_attention", error.message);
  return (data ?? null) as Attention | null;
}

/** "Get tickets" clicks per ticket site in the last 30 days, most first. */
export async function getAdminTicketSites(): Promise<TicketSiteClicks[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_ticket_sites");
  if (error) console.error("admin_ticket_sites", error.message);
  return (data ?? []) as TicketSiteClicks[];
}

/** The review queue, plus a short-lived link to a claim's document when one is open. */
export async function getReviewQueue(): Promise<
  import("@/lib/admin-review").ReviewQueue
> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_review_queue");
  if (error) console.error("admin_review_queue", error.message);
  return (data ?? {
    pending: [],
    done: [],
  }) as import("@/lib/admin-review").ReviewQueue;
}

export async function claimDocumentUrl(path: string): Promise<string | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("claim-documents")
    .createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

export type AdminProfileRow = {
  kind: "comedian" | "group";
  id: string;
  name: string;
  name_ar: string | null;
  slug: string;
  status: "draft" | "pending" | "published" | "archived";
  verified: boolean;
  seeded: boolean;
  admins: number;
  people: number;
  upcoming: number;
  created_at: string;
  /** The square profile photo, added from the profile tables (not part of admin_profiles). */
  photo_url?: string | null;
  /** Home country and Instagram link, also added from the profile tables. */
  country_code?: string | null;
  country_name?: string | null;
  instagram_url?: string | null;
  /** Comedians only: shown in the homepage "Comedians to track" section. */
  on_homepage?: boolean;
};
export type AdminProfiles = {
  stats: {
    comedians: number;
    groups: number;
    no_admin: number;
    pending: number;
  };
  rows: AdminProfileRow[];
};
export type AdminAccess = {
  id: string;
  name: string | null;
  email: string;
  role: "manager" | "moderator";
  status: string;
  via_team: boolean;
  since: string;
};

export async function getAdminProfiles(f: {
  kind: string;
  q: string;
  status: string;
  verified: string;
}): Promise<AdminProfiles> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_profiles", {
    p_kind: f.kind,
    p_q: f.q,
    p_status: f.status,
    p_verified: f.verified,
  });
  if (error) console.error("admin_profiles", error.message);
  const out = (data ?? {
    stats: { comedians: 0, groups: 0, no_admin: 0, pending: 0 },
    rows: [],
  }) as AdminProfiles;
  // Photo, home country and Instagram for the list: one small read per profile table that has rows (the super admin can read every profile).
  type Extra = {
    photo_url: string | null;
    instagram_url: string | null;
    on_homepage?: boolean;
    countries: { code: string; name: string } | null;
  };
  const extras = new Map<string, Extra>();
  const kinds = [...new Set(out.rows.map((r) => r.kind))];
  await Promise.all(
    kinds.map(async (k) => {
      const { data: rows, error: e } = await supabase
        .from(k === "group" ? "comedy_groups" : "comedians")
        .select(k === "group" ? "id, photo_url, instagram_url, countries(code, name)" : "id, photo_url, instagram_url, on_homepage, countries(code, name)");
      if (e) console.error("admin profile extras", e.message);
      for (const r of (rows ?? []) as unknown as (Extra & { id: string })[]) extras.set(`${k}:${r.id}`, r);
    }),
  );
  for (const r of out.rows) {
    const x = extras.get(`${r.kind}:${r.id}`);
    r.photo_url = x?.photo_url ?? null;
    r.instagram_url = x?.instagram_url?.trim() || null;
    r.country_code = x?.countries?.code ?? null;
    r.country_name = x?.countries?.name ?? null;
    if (r.kind === "comedian") r.on_homepage = x?.on_homepage === true;
  }
  return out;
}

export async function getAdminProfileAccess(
  kind: string,
  id: string,
): Promise<AdminAccess[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_profile_access", {
    p_kind: kind,
    p_id: id,
  });
  if (error) console.error("admin_profile_access", error.message);
  return (data ?? []) as AdminAccess[];
}

export type AdminShowRow = {
  id: string;
  slug: string;
  title: string;
  starts_at: string;
  status: "draft" | "pending" | "published" | "sold_out" | "cancelled";
  signal: "none" | "new" | "strong" | "fading";
  signal_request: "none" | "new" | "strong" | "fading" | null;
  zone: "local" | "outbound" | "inbound";
  ticket_url: string | null;
  source_type: string;
  city: string;
  country_code: string;
  venue: string | null;
  tour: string | null;
  tour_id: string | null;
  /** Listed in the homepage "Coming up" section (on by default). */
  on_homepage: boolean;
  /** Listed in Featured on What's on (off by default; read from the shows table). */
  on_whats_on?: boolean;
  /** Has a Spotlight placement that is on now or still to come (the star shows filled). */
  in_spotlight?: boolean;
  /** The show's own poster (null = it uses the tour poster). */
  poster_url: string | null;
  tour_poster_url: string | null;
  performers: string | null;
  added_by: string | null;
};
export type AdminShows = {
  stats: {
    upcoming: number;
    local: number;
    outbound: number;
    inbound: number;
    missing_ticket: number;
    cancelled: number;
    single?: number;
    on_tours?: number;
  };
  quality: {
    signal_requests: number;
    no_venue: number;
    tours_no_tickets: number;
    new_signal_days: number;
  };
  cities: { id: string; name: string; country_code: string; country?: string }[];
  comedians?: AdminShowComedian[];
  rows: AdminShowRow[];
};
export type AdminShowComedian = {
  id: string;
  name: string;
  photo_url: string | null;
  /** Missing until the groups migration is applied (then comedians only). */
  kind?: "comedian" | "group";
  upcoming: number;
};
export type AdminTourRow = {
  id: string;
  slug: string;
  name: string;
  status: string;
  poster_url: string | null;
  owner: string | null;
  owner_kind: "comedian" | "group";
  shows: number;
  upcoming: number;
  missing_ticket: number;
  countries: number;
  first_at: string | null;
  last_at: string | null;
  /** House icon: in the homepage On tour section. Before the database has the flag, every tour counts as on. */
  on_homepage?: boolean;
};
export type AdminPodcastRow = {
  id: string;
  slug: string;
  name: string;
  status: string;
  is_active: boolean;
  hosts: string | null;
  links: number;
};
export type AdminVenueRow = {
  id: string;
  name: string;
  name_ar: string | null;
  status: string;
  city: string;
  city_id: string;
  country_code: string;
  country_name: string;
  address: string | null;
  map_url: string | null;
  website: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  area: string | null;
  logo_url: string | null;
  /** Shown in the homepage Venues section (house icon). */
  on_homepage: boolean;
  slug: string;
  upcoming: number;
  added_by: string | null;
};

const EMPTY_SHOWS: AdminShows = {
  stats: {
    upcoming: 0,
    local: 0,
    outbound: 0,
    inbound: 0,
    missing_ticket: 0,
    cancelled: 0,
  },
  quality: {
    signal_requests: 0,
    no_venue: 0,
    tours_no_tickets: 0,
    new_signal_days: 7,
  },
  cities: [],
  rows: [],
};

export async function getAdminShows(f: {
  q: string;
  status: string;
  /** City ids; empty = all cities. */
  cities: string[];
  /** Comedian id; "" = all comedians. */
  comedian: string;
  period: string;
  /** "single" = not on a tour, "tour" = tour dates only. */
  kind: "single" | "tour" | "";
}): Promise<AdminShows> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_shows", {
    p_q: f.q,
    p_zone: "",
    p_status: f.status,
    p_cities: f.cities,
    p_comedian: f.comedian || null,
    p_period: f.period,
    p_kind: f.kind,
  });
  if (error) console.error("admin_shows", error.message);
  const shows = (data ?? EMPTY_SHOWS) as AdminShows;
  // Only comedians in the Performer line, never a group, club or organiser (Dina, 2026-12-18).
  const rows = shows.rows ?? [];
  if (rows.some((r) => r.performers)) {
    const { data: groups, error: e2 } = await supabase.from("comedy_groups").select("name").limit(5000);
    if (e2) console.error("admin_shows group names", e2.message);
    const names = new Set(((groups ?? []) as { name: string }[]).map((g) => g.name));
    for (const r of rows) {
      if (!r.performers) continue;
      r.performers = r.performers.split(", ").filter((n) => !names.has(n)).join(", ") || null;
    }
  }
  // The "Featured on What's on" flag, read from the shows table (the super admin can read every show).
  if (rows.length > 0) {
    const { data: wo, error: e3 } = await supabase
      .from("shows")
      .select("id, on_whats_on")
      .in("id", rows.map((r) => r.id));
    if (e3) console.error("admin shows what's on flag", e3.message);
    const on = new Set(((wo ?? []) as unknown as { id: string; on_whats_on: boolean }[]).filter((r) => r.on_whats_on).map((r) => r.id));
    for (const r of rows) r.on_whats_on = on.has(r.id);
    // Shows in the Spotlight now or later (Dina, 21 Dec 2026: the star is filled for them).
    const { data: sp, error: e4 } = await supabase
      .from("spotlight_placements")
      .select("show_id")
      .gt("ends_at", new Date().toISOString())
      .in("show_id", rows.map((r) => r.id));
    if (e4) console.error("admin shows spotlight flag", e4.message);
    const lit = new Set(((sp ?? []) as { show_id: string }[]).map((r) => r.show_id));
    for (const r of rows) r.in_spotlight = lit.has(r.id);
  }
  return shows;
}

async function adminList<T>(
  fn: "admin_tours" | "admin_podcasts" | "admin_venues",
  q: string,
  status: string,
): Promise<T[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, { p_q: q, p_status: status });
  if (error) console.error(fn, error.message);
  return (data ?? []) as T[];
}
export async function getAdminTours(q: string, status: string): Promise<AdminTourRow[]> {
  const rows = await adminList<AdminTourRow>("admin_tours", q, status);
  if (rows.length === 0) return rows;
  // The "Show on homepage" flag, read from the tours table (the super admin can read every tour).
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tours")
    .select("id, on_homepage")
    .in("id", rows.map((r) => r.id));
  if (error) console.error("admin tours homepage flag", error.message);
  const flags = new Map(((data ?? []) as unknown as { id: string; on_homepage: boolean }[]).map((r) => [r.id, r.on_homepage]));
  for (const r of rows) r.on_homepage = flags.get(r.id) !== false;
  return rows;
}
export const getAdminPodcasts = (q: string, status: string) =>
  adminList<AdminPodcastRow>("admin_podcasts", q, status);
export const getAdminVenues = (q: string, status: string) =>
  adminList<AdminVenueRow>("admin_venues", q, status);

export type AdminAccountRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  /** Photo from /account; older databases without it leave it out. */
  avatar_url?: string | null;
  /** From its pages: Manager on any page, only Moderator, or Member (no pages). */
  type: "member" | "moderator" | "manager";
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  confirmed_at: string | null;
  provider: string;
  two_step: boolean;
  suspended: boolean;
  super_admin: boolean;
  team_member: boolean;
  status: "active" | "unconfirmed" | "suspended";
  profiles: {
    access_id?: string;
    profile_id?: string;
    name: string;
    kind: "comedian" | "group" | "venue";
    slug: string;
    role: "manager" | "moderator";
    via_team: boolean;
  }[];
};
export type AdminAccountDetail = AdminAccountRow & {
  team: { name: string | null; status: string }[];
  member_of: { name: string | null; scope: string }[];
  claims?: { name: string | null; kind: string; method: string | null; status: string; created_at: string }[];
  activity?: { at: string; action: string; type: string; name: string | null }[];
};
export type AdminAccounts = {
  stats: {
    total: number;
    members?: number;
    moderators?: number;
    managers: number;
    unconfirmed: number;
    suspended: number;
    new_7: number;
  };
  rows: AdminAccountRow[];
};

export async function getAdminAccounts(f: {
  q: string;
  type: string;
  status: string;
}): Promise<AdminAccounts> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_accounts", {
    p_q: f.q,
    p_type: f.type,
    p_status: f.status,
  });
  if (error) console.error("admin_accounts", error.message);
  return (data ?? {
    stats: {
      total: 0,
      moderators: 0,
      managers: 0,
      unconfirmed: 0,
      suspended: 0,
      new_7: 0,
    },
    rows: [],
  }) as AdminAccounts;
}

export async function getAdminAccount(
  id: string,
): Promise<AdminAccountDetail | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_account", { p_id: id });
  if (error) console.error("admin_account", error.message);
  return (data ?? null) as AdminAccountDetail | null;
}

export type AdminPlacement = {
  id: string;
  show_id: string;
  title: string;
  slug: string;
  show_at: string;
  city: string;
  starts_at: string;
  ends_at: string;
  priority: number;
  preferred_slide: number | null;
  is_paid: boolean;
  amount: number | null;
  currency: string;
  client_name: string | null;
  notes: string | null;
  impressions: number;
  clicks: number;
  is_hidden: boolean;
  state: "live" | "scheduled" | "ended";
  /** The show's main act (comedian, or group / club), looked up after the RPC. */
  performer: PlacementPerformer | null;
};
export type AdminSpotlight = {
  stats: {
    live: number;
    scheduled: number;
    views: number;
    clicks: number;
    revenue: number;
  };
  live: AdminPlacement[];
  placements: AdminPlacement[];
  settings: { slides: number; seconds: number };
};
export type SpotlightShowOption = {
  id: string;
  title: string;
  starts_at: string;
  city: string;
};

export async function getAdminSpotlight(): Promise<AdminSpotlight> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_spotlight");
  if (error) console.error("admin_spotlight", error.message);
  const out = (data ?? {
    stats: { live: 0, scheduled: 0, views: 0, clicks: 0, revenue: 0 },
    live: [],
    placements: [],
    settings: { slides: 5, seconds: 6 },
  }) as AdminSpotlight;
  // Comedian or group / club name for each placement's show.
  const ids = [...new Set([...out.live, ...out.placements].map((p) => p.show_id))];
  const acts = new Map<string, PlacementAct[]>();
  if (ids.length) {
    const { data: rows, error: e2 } = await supabase
      .from("show_performers")
      .select("show_id, billing_order, link_status, comedians(name), comedy_groups(name)")
      .in("show_id", ids);
    if (e2) console.error("admin_spotlight performers", e2.message);
    for (const r of (rows ?? []) as unknown as (PlacementAct & { show_id: string })[]) {
      acts.set(r.show_id, [...(acts.get(r.show_id) ?? []), r]);
    }
  }
  const withAct = (p: AdminPlacement): AdminPlacement => ({
    ...p,
    performer: placementPerformer(acts.get(p.show_id)),
  });
  return { ...out, live: out.live.map(withAct), placements: out.placements.map(withAct) };
}

export async function getSpotlightShowOptions(
  q: string,
): Promise<SpotlightShowOption[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_spotlight_shows", {
    p_q: q,
  });
  if (error) console.error("admin_spotlight_shows", error.message);
  return (data ?? []) as SpotlightShowOption[];
}

/**
 * One upcoming published show for the Spotlight form, by id. Used when a show
 * is chosen from search results or from the star in Shows and tours, which can
 * be later than the first 20 shows the picker lists.
 */
export async function getSpotlightShow(
  id: string,
): Promise<SpotlightShowOption | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_upcoming_shows")
    .select("id, title, starts_at, city_name")
    .eq("id", id)
    .eq("status", "published")
    .gt("starts_at", new Date().toISOString())
    .maybeSingle();
  if (error) console.error("getSpotlightShow", error.message);
  if (!data) return null;
  const row = data as { id: string; title: string; starts_at: string; city_name: string | null };
  return { id: row.id, title: row.title, starts_at: row.starts_at, city: row.city_name ?? "" };
}

export type AdminActivity = {
  rows: import("@/lib/admin-activity").ActivityEntry[];
  people: { id: string; name: string }[];
  more: boolean;
};
export type ActivityFilters = {
  q: string;
  who: string;
  type: string;
  action: string;
  period: string;
  limit: number;
};

/** One page of the activity log. Null when the database says this is not a super admin with 2-step. */
export async function fetchActivity(
  f: ActivityFilters,
): Promise<AdminActivity | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_activity", {
    p_q: f.q,
    p_who: f.who || null,
    p_type: f.type,
    p_action: f.action,
    p_period: f.period,
    p_before: null,
    p_limit: f.limit,
  });
  if (error) console.error("admin_activity", error.message);
  return (data ?? null) as AdminActivity | null;
}

export async function getAdminActivity(
  f: ActivityFilters,
): Promise<AdminActivity> {
  await requireSuperAdmin();
  return (await fetchActivity(f)) ?? { rows: [], people: [], more: false };
}

export type SiteErrorFilters = {
  q: string;
  source: string;
  period: string;
  limit: number;
};
export type SiteErrorLog = { rows: SiteError[]; more: boolean; last24: number };

/** Error log rows (the database checks the super admin and 2-step; null for anyone else). */
export async function fetchSiteErrors(
  f: SiteErrorFilters,
): Promise<SiteErrorLog | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_site_errors", {
    p_q: f.q,
    p_source: f.source,
    p_period: f.period,
    p_limit: f.limit,
  });
  if (error) console.error("admin_site_errors", error.message);
  return (data ?? null) as SiteErrorLog | null;
}

export async function getSiteErrors(f: SiteErrorFilters): Promise<SiteErrorLog> {
  await requireSuperAdmin();
  return (await fetchSiteErrors(f)) ?? { rows: [], more: false, last24: 0 };
}

/** How many different errors happened in the last 24 hours (for the red number on the tab). */
export async function getSiteErrorCount(): Promise<number> {
  return (await fetchSiteErrors({ q: "", source: "", period: "today", limit: 1 }))?.last24 ?? 0;
}

export type AdminSettings = {
  settings: Record<string, unknown>;
  countries: {
    id: string;
    code: string;
    name: string;
    region: string | null;
    is_market: boolean;
    cities: { id: string; name: string; slug: string; venues: number }[];
  }[];
  venues: { published: number; pending: number };
  super_admins: {
    name: string | null;
    email: string | null;
    two_step: boolean;
  }[];
};

export async function getAdminSettings(): Promise<AdminSettings> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_settings");
  if (error) console.error("admin_settings", error.message);
  const result = (data ?? {
    settings: {},
    countries: [],
    venues: { published: 0, pending: 0 },
    super_admins: [],
  }) as AdminSettings;
  // Egypt first, then A to Z (the database groups them by region).
  return { ...result, countries: [...result.countries].sort(byCountryName) };
}

export type AdminMessage = {
  id: string;
  name: string;
  email: string;
  sender_type: string | null;
  topic: string | null;
  page_url: string | null;
  message: string;
  status: "new" | "replied" | "closed";
  created_at: string;
};

/** Contact form messages, newest first (super admin only, through RLS). */
export async function getAdminMessages(opts: {
  status: string;
  q: string;
  limit: number;
}): Promise<{
  rows: AdminMessage[];
  counts: Record<"new" | "replied" | "closed", number>;
  more: boolean;
}> {
  await requireSuperAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("contact_messages")
    .select(
      "id, name, email, sender_type, topic, page_url, message, status, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(opts.limit + 1);
  if (opts.status) query = query.eq("status", opts.status);
  const q = opts.q.replace(/[%_,()\\]/g, " ").trim();
  if (q)
    query = query.or(
      `name.ilike.%${q}%,email.ilike.%${q}%,message.ilike.%${q}%`,
    );
  const count = (s: string) =>
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", s);
  const [list, n, r, c] = await Promise.all([
    query,
    count("new"),
    count("replied"),
    count("closed"),
  ]);
  if (list.error) console.error("contact_messages", list.error.message);
  const rows = (list.data ?? []) as AdminMessage[];
  return {
    rows: rows.slice(0, opts.limit),
    counts: { new: n.count ?? 0, replied: r.count ?? 0, closed: c.count ?? 0 },
    more: rows.length > opts.limit,
  };
}

export type DeleteImpact = { name: string; solo_shows: number; shared_shows: number; tours: number; solo_podcasts: number };

/** What deleting a profile would remove, for the confirm step. */
export async function getDeleteImpact(kind: "comedian" | "group", id: string): Promise<DeleteImpact | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_profile_delete_impact", { p_kind: kind, p_id: id });
  if (error) console.error("admin_profile_delete_impact", error.message);
  return (data ?? null) as DeleteImpact | null;
}

export type SocialComedian = {
  id: string;
  name: string;
  name_ar: string | null;
  slug: string;
  photo_url: string | null;
  instagram_url: string | null;
  status: string;
};

/** Every comedian (any status) for the Social images picker, A to Z. */
export async function getSocialComedians(): Promise<SocialComedian[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comedians")
    .select("id, name, name_ar, slug, photo_url, instagram_url, status")
    .order("name")
    .limit(2000);
  if (error) console.error("social comedians", error.message);
  return (data ?? []) as SocialComedian[];
}

/**
 * The website's numbers for the Milestones tab of Social images (what people
 * can see on the site): published comedians, groups and clubs (not show
 * organisers), public shows including past ones, published venues and the
 * cities they are in.
 */
export async function getMilestoneCounts(): Promise<import("@/lib/social/milestone").MilestoneCounts> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const count = (q: PromiseLike<{ count: number | null; error: { message: string } | null }>, label: string) =>
    Promise.resolve(q).then(({ count, error }) => {
      if (error) console.error("milestone", label, error.message);
      return count ?? 0;
    });
  const [comedians, groups, shows, venues] = await Promise.all([
    count(supabase.from("comedians").select("id", { count: "exact", head: true }).eq("status", "published"), "comedians"),
    count(supabase.from("comedy_groups").select("id", { count: "exact", head: true }).eq("status", "published").eq("is_organiser", false), "groups"),
    count(supabase.from("shows").select("id", { count: "exact", head: true }).in("status", [...PUBLIC_STATUSES]), "shows"),
    supabase.from("venues").select("city_id").eq("status", "published").limit(5000),
  ]);
  if (venues.error) console.error("milestone venues", venues.error.message);
  const rows = (venues.data ?? []) as { city_id: string | null }[];
  return { comedians, groups, shows, venues: rows.length, cities: new Set(rows.map((r) => r.city_id).filter(Boolean)).size };
}

/**
 * Shows with at least one performer (a comedian, or a group / club with its lineup) for the Show
 * tab of Social images, soonest first. Only shows people can see on the site
 * (published or sold out); the page hides past ones unless asked.
 */
export async function getSocialShows(): Promise<ShowPost[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shows")
    .select(SHOW_POST_SELECT)
    .in("status", [...PUBLIC_STATUSES])
    .order("starts_at", { ascending: true })
    .limit(3000);
  if (error) console.error("social shows", error.message);
  return ((data ?? []) as unknown as RawShowPost[]).map(toShowPost).filter((s): s is ShowPost => s !== null);
}

/** Published tours with upcoming dates for the Tour tab of Social images, the soonest next date first. */
export async function getSocialTours(): Promise<TourPost[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("tours").select(TOUR_POST_SELECT).eq("status", "published").limit(1000);
  if (error) console.error("social tours", error.message);
  const now = Date.now();
  return ((data ?? []) as unknown as RawTourPost[])
    .map((t) => toTourPost(t, now))
    .filter((t): t is TourPost => t !== null)
    .sort((a, b) => a.dates[0].startsAt.localeCompare(b.dates[0].startsAt));
}

/** Daily numbers for the Insights tab (views, show views, ticket clicks, unique people, shows) between two Cairo days. */
export async function getAdminInsightsDaily(from: string, to: string): Promise<import("@/lib/insights").DayRow[] | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_insights_daily", { p_from: from, p_to: to });
  if (error) {
    console.error("admin_insights_daily", error.message);
    return null;
  }
  return (data ?? []) as import("@/lib/insights").DayRow[];
}

/** Sources, devices, countries and cities of page views between two Cairo days (Insights part 3). */
export async function getAdminInsightsBreakdown(from: string, to: string): Promise<import("@/lib/insights").Breakdown | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_insights_breakdown", { p_from: from, p_to: to });
  if (error) {
    console.error("admin_insights_breakdown", error.message);
    return null;
  }
  return (data ?? null) as import("@/lib/insights").Breakdown | null;
}

/** Most viewed comedians, groups, tours and shows, and shows with most ticket clicks (Insights part 4). */
export async function getAdminInsightsTop(from: string, to: string): Promise<import("@/lib/insights").TopLists | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_insights_top", { p_from: from, p_to: to });
  if (error) {
    console.error("admin_insights_top", error.message);
    return null;
  }
  return (data ?? null) as import("@/lib/insights").TopLists | null;
}

/** Comedians, groups, tours and shows whose name matches, for the Insights search (part 5). */
export async function findInsightItems(q: string): Promise<import("@/lib/insights").FoundItem[]> {
  await requireSuperAdmin();
  const { searchTerm } = await import("@/lib/insights");
  const term = searchTerm(q);
  if (!term) return [];
  const supabase = await createClient();
  const like = `%${term}%`;
  const [c, g, t, s] = await Promise.all([
    supabase.from("comedians").select("name, slug").ilike("name", like).order("name").limit(5),
    supabase.from("comedy_groups").select("name, slug").ilike("name", like).order("name").limit(5),
    supabase.from("tours").select("name, slug").ilike("name", like).order("name").limit(5),
    supabase.from("shows").select("title, slug, starts_at").ilike("title", like).order("starts_at", { ascending: false }).limit(8),
  ]);
  for (const r of [c, g, t, s]) if (r.error) console.error("findInsightItems", r.error.message);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });
  return [
    ...(c.data ?? []).map((r) => ({ kind: "comedian" as const, name: r.name, slug: r.slug })),
    ...(g.data ?? []).map((r) => ({ kind: "group" as const, name: r.name, slug: r.slug })),
    ...(t.data ?? []).map((r) => ({ kind: "tour" as const, name: r.name, slug: r.slug })),
    ...(s.data ?? []).map((r) => ({ kind: "show" as const, name: r.title, slug: r.slug, note: day(r.starts_at) })),
  ];
}

/** One comedian, group, tour or show: daily numbers, the period before, sources and places, its shows (Insights part 5). */
export async function getItemInsights(
  kind: import("@/lib/insights").ItemKind,
  slug: string,
  r: { from: string; to: string; prevFrom: string; prevTo: string },
): Promise<import("@/lib/insights").ItemInsights | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_insights_entity", {
    p_kind: kind,
    p_slug: slug,
    p_from: r.from,
    p_to: r.to,
    p_prev_from: r.prevFrom,
    p_prev_to: r.prevTo,
  });
  if (error) console.error("admin_insights_entity", error.message);
  return (data ?? null) as import("@/lib/insights").ItemInsights | null;
}

/** @comedy_radar followers per day between two Cairo days, and the last check (Insights). */
export async function getAdminInstagram(from: string, to: string): Promise<import("@/lib/instagram").InstagramInsights | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_instagram", { p_from: from, p_to: to });
  if (error) {
    console.error("admin_instagram", error.message);
    return null;
  }
  return (data ?? null) as import("@/lib/instagram").InstagramInsights | null;
}

/** Settings > Homepage: whether the Spotlight and Comedians to track have anything to show. */
export async function getHomepageStatus(): Promise<{ spotlight: number; comedians: number }> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const [spot, people] = await Promise.all([
    supabase.from("v_spotlight").select("id", { count: "exact", head: true }),
    supabase.from("comedians").select("id", { count: "exact", head: true }).eq("on_homepage", true),
  ]);
  if (spot.error) console.error("homepage status spotlight", spot.error.message);
  if (people.error) console.error("homepage status comedians", people.error.message);
  return { spotlight: spot.count ?? 0, comedians: people.count ?? 0 };
}
