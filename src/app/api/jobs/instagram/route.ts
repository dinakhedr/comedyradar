import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { checkGoogleSearch } from "@/lib/google-search-server";
import { markInstagramAutoSave, saveInstagramToday } from "@/lib/instagram-server";

/**
 * Schedule (vercel.json "instagram-followers", 00:01 and 12:01 Cairo): saves today's @comedy_radar
 * follower count. Vercel sends "Authorization: Bearer <CRON_SECRET>"; anything
 * else gets 401, so nobody else can trigger it. Afterwards it also runs the daily Google
 * check: the Vercel firewall rule "Data-centre robots" lets only this address through.
 */
function allowed(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!allowed(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const result = await saveInstagramToday();
  if (result.ok) await markInstagramAutoSave();
  else console.error("instagram followers", result.message);
  after(() => checkGoogleSearch());
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
