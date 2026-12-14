import { createPublicClient } from "@/lib/supabase/public";
import { isBot, parseStat } from "@/lib/page-stats";
import { hasAuthCookie, skipsCounting } from "@/lib/no-count";
import { createClient } from "@/lib/supabase/server";
import { deviceOf, ipOf, placeOf, sourceOf, visitHints } from "@/lib/visit-details";

/** The super admin's own visits are never counted (also checked from the session, not only the cookie). */
async function isSuperAdmin(): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    if (!sub) return false;
    const { data: row } = await supabase
      .from("accounts")
      .select("is_super_admin, is_suspended")
      .eq("id", sub)
      .maybeSingle();
    return Boolean(row?.is_super_admin && !row?.is_suspended);
  } catch {
    return false;
  }
}

/**
 * Counts one page view or "Get tickets" click (sent with navigator.sendBeacon).
 * Keeps the daily totals, and (visitor insights) one row per view or ticket
 * click with country, city, source and device. The IP only goes to the
 * database to make a visitor code that changes every day; it is never stored.
 */
export async function POST(request: Request) {
  if (isBot(request.headers.get("user-agent"))) return new Response(null, { status: 204 });
  const cookie = request.headers.get("cookie");
  if (skipsCounting(cookie)) return new Response(null, { status: 204 });
  let body: unknown = null;
  try {
    body = JSON.parse((await request.text()).slice(0, 1000));
  } catch {
    return new Response(null, { status: 400 });
  }
  const stat = parseStat(body);
  if (!stat) return new Response(null, { status: 400 });
  if (hasAuthCookie(cookie) && (await isSuperAdmin())) return new Response(null, { status: 204 });
  const db = createPublicClient();
  if (db) {
    const ua = request.headers.get("user-agent");
    const { ref, utm } = visitHints(body);
    const { country, city } = placeOf(request.headers);
    // Visitor row first: record_visit returns "burst" for a robot burst (many new
    // computers from one city within seconds), and then the daily total is skipped too.
    let counted = true;
    if (!stat.kind.startsWith("spotlight_")) {
      const visit = await db.rpc("record_visit", {
        // WhatsApp and Call taps are ticket clicks for visitor insights.
        p_kind: stat.kind === "whatsapp_click" || stat.kind === "call_click" ? "ticket_click" : stat.kind,
        p_id: stat.id,
        p_ip: ipOf(request.headers),
        p_browser: ua,
        p_country: country,
        p_city: city,
        p_source: sourceOf(ref, utm, ua, request.headers.get("host")),
        p_device: deviceOf(ua),
      });
      if (visit.error) console.error("record_visit", visit.error.message);
      else if (visit.data === "burst") counted = false;
    }
    if (counted) {
      const counter = await db.rpc("record_page_stat", { p_kind: stat.kind, p_id: stat.id });
      if (counter.error) console.error("record_page_stat", counter.error.message);
    }
  }
  return new Response(null, { status: 204 });
}
