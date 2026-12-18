import "server-only";
import type { ManagedProfile } from "@/lib/dashboard";
import { requireAccount } from "@/lib/data/dashboard";
import { createClient } from "@/lib/supabase/server";

/**
 * Dashboard overview, redesigned with Dina on 18 Dec 2026 (canvas page "Dashboard overview",
 * board "Chosen"): numbers against the 30 days before, the next show, a 30-day chart,
 * upcoming and past shows with their views and clicks, what needs attention, and how
 * complete each profile is. Runs as the signed-in account, so RLS decides what it reads.
 */

export type OvShow = {
  id: string;
  slug: string;
  title: string;
  starts_at: string;
  status: string;
  city_name: string | null;
  venue_name: string | null;
  performers: string[];
  poster: string | null;
  hasBooking: boolean;
  views: number;
  clicks: number;
};

export type ProfileHealth = { id: string; done: number; total: number; missing: string[] };

export type OverviewPlus = {
  upcoming: OvShow[];
  upcomingCount: number;
  past: OvShow[];
  pastCount: number;
  drafts: { id: string; title: string }[];
  noBooking: OvShow[];
  pendingReview: number;
  views: number;
  clicks: number;
  prevViews: number;
  prevClicks: number;
  /** One entry per day, oldest first; null when the daily numbers can't be read. */
  daily: { day: string; views: number; clicks: number }[] | null;
  health: Map<string, ProfileHealth>;
};

const DAYS = 30;
const LIST = 10;

type Performer = { comedian_id: string | null; group_id: string | null; comedians: { name: string } | null; comedy_groups: { name: string } | null };
type RawShow = {
  id: string;
  slug: string;
  title: string;
  starts_at: string;
  status: string;
  ticket_url: string | null;
  booking_phone: string | null;
  free_entry: boolean | null;
  poster_url: string | null;
  poster_tall_url: string | null;
  cities: { name: string } | null;
  venues: { name: string } | null;
  show_performers: Performer[] | null;
};
type StatRow = { kind: string; entity_id: string; total: number | string };

const SHOW_SELECT =
  "id, slug, title, starts_at, status, ticket_url, booking_phone, free_entry, poster_url, poster_tall_url, cities(name), venues!shows_venue_id_fkey(name), " +
  "show_performers(comedian_id, group_id, comedians(name), comedy_groups(name))";

const cairoDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

export async function getOverviewPlus(profiles: ManagedProfile[], picked: ManagedProfile | null): Promise<OverviewPlus> {
  const account = await requireAccount();
  const supabase = await createClient();
  const scope = picked ? [picked] : profiles;
  const comedianIds = scope.filter((p) => p.kind === "comedian").map((p) => p.id);
  const groupIds = scope.filter((p) => p.kind === "group").map((p) => p.id);

  const filters = [
    comedianIds.length ? `comedian_id.in.(${comedianIds.join(",")})` : null,
    groupIds.length ? `group_id.in.(${groupIds.join(",")})` : null,
  ].filter(Boolean);
  const [performerRows, ownRows, tourRows, comedianRows, groupRows] = await Promise.all([
    filters.length
      ? supabase.from("show_performers").select("show_id").or(filters.join(",")).limit(2000)
      : Promise.resolve({ data: [] as { show_id: string }[] }),
    picked ? Promise.resolve({ data: [] as { id: string }[] }) : supabase.from("shows").select("id").eq("created_by", account.id).limit(1000),
    filters.length ? supabase.from("tours").select("id").or(filters.join(",")).limit(500) : Promise.resolve({ data: [] as { id: string }[] }),
    comedianIds.length
      ? supabase.from("comedians").select("id, bio, photo_url, name_ar, instagram_url, tiktok_url, youtube_url, facebook_url").in("id", comedianIds)
      : Promise.resolve({ data: [] }),
    groupIds.length
      ? supabase.from("comedy_groups").select("id, bio, photo_url, name_ar, instagram_url, tiktok_url, youtube_url, facebook_url").in("id", groupIds)
      : Promise.resolve({ data: [] }),
  ]);
  const showIds = [
    ...new Set([
      ...((performerRows.data ?? []) as { show_id: string }[]).map((r) => r.show_id),
      ...((ownRows.data ?? []) as { id: string }[]).map((r) => r.id),
    ]),
  ];

  const now = new Date();
  const nowIso = now.toISOString();
  const since30 = cairoDay(new Date(now.getTime() - (DAYS - 1) * 86_400_000));
  const since60 = cairoDay(new Date(now.getTime() - (2 * DAYS - 1) * 86_400_000));
  const none = Promise.resolve({ data: [] as RawShow[], count: 0 });

  const [upRes, pastRes, draftRes, pendingRes, stats30, stats60, dailyRes] = await Promise.all([
    showIds.length
      ? supabase.from("shows").select(SHOW_SELECT, { count: "exact" }).in("id", showIds).gte("starts_at", nowIso).not("status", "in", "(cancelled,archived)").order("starts_at").limit(LIST)
      : none,
    showIds.length
      ? supabase.from("shows").select(SHOW_SELECT, { count: "exact" }).in("id", showIds).lt("starts_at", nowIso).in("status", ["published", "sold_out", "cancelled"]).order("starts_at", { ascending: false }).limit(LIST)
      : none,
    showIds.length
      ? supabase.from("shows").select("id, title").in("id", showIds).eq("status", "draft").gte("starts_at", nowIso).order("starts_at").limit(20)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    showIds.length ? supabase.from("shows").select("id", { count: "exact", head: true }).in("id", showIds).eq("status", "pending") : Promise.resolve({ count: 0 }),
    supabase.rpc("my_page_stats", { p_since: since30 }),
    supabase.rpc("my_page_stats", { p_since: since60 }),
    supabase.rpc("my_page_stats_daily", { p_since: since30 }),
  ]);
  if (stats30.error) console.error("my_page_stats", stats30.error.message);
  if (dailyRes.error) console.error("my_page_stats_daily", dailyRes.error.message);

  // Only count the profiles in view, their shows and their tours.
  const inScope = new Set([...scope.map((p) => p.id), ...showIds, ...((tourRows.data ?? []) as { id: string }[]).map((t) => t.id)]);
  const sum = (rows: StatRow[]) => {
    let views = 0;
    let clicks = 0;
    const byShow = new Map<string, { views: number; clicks: number }>();
    for (const r of rows) {
      if (!inScope.has(r.entity_id)) continue;
      const n = Number(r.total) || 0;
      const e = byShow.get(r.entity_id) ?? { views: 0, clicks: 0 };
      if (r.kind === "ticket_click" || r.kind === "whatsapp_click" || r.kind === "call_click") {
        clicks += n;
        e.clicks += n;
      } else if (!r.kind.startsWith("spotlight")) {
        views += n;
        if (r.kind === "show_view") e.views += n;
      }
      byShow.set(r.entity_id, e);
    }
    return { views, clicks, byShow };
  };
  const s30 = sum((stats30.data ?? []) as StatRow[]);
  const s60 = sum((stats60.data ?? []) as StatRow[]);

  const map = (s: RawShow): OvShow => ({
    id: s.id,
    slug: s.slug,
    title: s.title,
    starts_at: s.starts_at,
    status: s.status,
    city_name: s.cities?.name ?? null,
    venue_name: s.venues?.name ?? null,
    // Only comedians, never a group, club or organiser (Dina, 2026-12-18).
    performers: (s.show_performers ?? []).map((p) => p.comedians?.name).filter((n): n is string => !!n),
    poster: s.poster_tall_url || s.poster_url || null,
    hasBooking: !!(s.ticket_url?.trim() || s.booking_phone?.trim() || s.free_entry),
    views: s30.byShow.get(s.id)?.views ?? 0,
    clicks: s30.byShow.get(s.id)?.clicks ?? 0,
  });
  const upcoming = ((upRes.data ?? []) as unknown as RawShow[]).map(map);
  const past = ((pastRes.data ?? []) as unknown as RawShow[]).map(map);

  let daily: OverviewPlus["daily"] = null;
  if (!dailyRes.error) {
    const days = new Map<string, { views: number; clicks: number }>();
    for (let i = DAYS - 1; i >= 0; i--) days.set(cairoDay(new Date(now.getTime() - i * 86_400_000)), { views: 0, clicks: 0 });
    for (const r of (dailyRes.data ?? []) as (StatRow & { day: string })[]) {
      if (!inScope.has(r.entity_id) || r.kind.startsWith("spotlight")) continue;
      const d = days.get(r.day);
      if (!d) continue;
      const n = Number(r.total) || 0;
      if (r.kind === "ticket_click" || r.kind === "whatsapp_click" || r.kind === "call_click") d.clicks += n;
      else d.views += n;
    }
    daily = [...days].map(([day, v]) => ({ day, ...v }));
  }

  type Raw = { id: string; bio: string | null; photo_url: string | null; name_ar: string | null; instagram_url: string | null; tiktok_url: string | null; youtube_url: string | null; facebook_url: string | null };
  const health = new Map<string, ProfileHealth>();
  for (const r of [...((comedianRows.data ?? []) as Raw[]), ...((groupRows.data ?? []) as Raw[])]) {
    const checks: [boolean, string][] = [
      [!!r.photo_url, "photo"],
      [!!r.bio?.trim(), "bio"],
      [!!r.name_ar?.trim(), "Arabic name"],
      [!!r.instagram_url?.trim(), "Instagram link"],
      [!!(r.tiktok_url || r.youtube_url || r.facebook_url), "another social link"],
    ];
    health.set(r.id, { id: r.id, done: checks.filter((c) => c[0]).length, total: checks.length, missing: checks.filter((c) => !c[0]).map((c) => c[1]) });
  }

  return {
    upcoming,
    upcomingCount: upRes.count ?? upcoming.length,
    past,
    pastCount: pastRes.count ?? past.length,
    drafts: (draftRes.data ?? []) as { id: string; title: string }[],
    noBooking: upcoming.filter((s) => (s.status === "published" || s.status === "sold_out") && !s.hasBooking),
    pendingReview: (pendingRes.count ?? 0) + scope.filter((p) => p.status === "pending").length,
    views: s30.views,
    clicks: s30.clicks,
    prevViews: Math.max(0, s60.views - s30.views),
    prevClicks: Math.max(0, s60.clicks - s30.clicks),
    daily,
    health,
  };
}
