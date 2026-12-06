import { createPublicClient } from "@/lib/supabase/public";
import { isBot, parseStat } from "@/lib/page-stats";
import { hasAuthCookie, skipsCounting } from "@/lib/no-count";
import { createClient } from "@/lib/supabase/server";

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
 * Only totals per day are kept; nothing about the visitor is stored.
 */
export async function POST(request: Request) {
  if (isBot(request.headers.get("user-agent"))) return new Response(null, { status: 204 });
  const cookie = request.headers.get("cookie");
  if (skipsCounting(cookie)) return new Response(null, { status: 204 });
  let body: unknown = null;
  try {
    body = JSON.parse((await request.text()).slice(0, 500));
  } catch {
    return new Response(null, { status: 400 });
  }
  const stat = parseStat(body);
  if (!stat) return new Response(null, { status: 400 });
  if (hasAuthCookie(cookie) && (await isSuperAdmin())) return new Response(null, { status: 204 });
  const db = createPublicClient();
  if (db) {
    const { error } = await db.rpc("record_page_stat", { p_kind: stat.kind, p_id: stat.id });
    if (error) console.error("record_page_stat", error.message);
  }
  return new Response(null, { status: 204 });
}
