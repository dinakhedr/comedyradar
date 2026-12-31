import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSitemapData } from "@/lib/data/sitemap";
import { googleAccessToken } from "@/lib/ga-server";
import { parseGaKey } from "@/lib/ga";
import { googleCheckDue, isOnGoogle, parseSitemap, pickSite, searchError, type GoogleReport } from "@/lib/google-search";
import { STATIC_SITEMAP } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/**
 * Asks Google Search Console once a day whether the sitemap and the pages are fine
 * (Overview > Needs attention > Google). Uses the same robot account as Google
 * Analytics (GA_SERVICE_ACCOUNT_KEY). Run by the Instagram schedule, because the
 * firewall only lets that address through, and as a fallback when Overview opens.
 */
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const API = "https://searchconsole.googleapis.com";
/** Google allows 2,000 page checks a day; this keeps the job short. */
const MAX_OTHERS = 60;
const AT_ONCE = 5;

export const googleSearchConfigured = () => !!process.env.GA_SERVICE_ACCOUNT_KEY && !!process.env.SUPABASE_SECRET_KEY;

class SearchError extends Error {}

async function ask(token: string, path: string, post?: object): Promise<unknown> {
  const res = await fetch(`${API}${path}`, {
    method: post ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(post ? { "content-type": "application/json" } : {}) },
    ...(post ? { body: JSON.stringify(post) } : {}),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new SearchError(searchError(res.status, body));
  return body;
}

/** Whether each path is on Google, a few at a time. Null = no answer for that page. */
async function inspect(token: string, site: string, paths: string[]) {
  const out: (boolean | null)[] = [];
  let failed: SearchError | null = null;
  for (let i = 0; i < paths.length; i += AT_ONCE) {
    out.push(
      ...(await Promise.all(
        paths.slice(i, i + AT_ONCE).map((p) =>
          ask(token, "/v1/urlInspection/index:inspect", { inspectionUrl: `${SITE_URL}${p}`, siteUrl: site })
            .then(isOnGoogle)
            .catch((e) => {
              if (e instanceof SearchError) failed = e;
              return null;
            }),
        ),
      )),
    );
  }
  if (failed && out.every((x) => x === null)) throw failed;
  return out;
}

async function readGoogle(): Promise<GoogleReport> {
  const key = parseGaKey(process.env.GA_SERVICE_ACCOUNT_KEY);
  if (!key) throw new SearchError("GA_SERVICE_ACCOUNT_KEY in Vercel should be the whole downloaded JSON key file.");
  const t = await googleAccessToken(key, SCOPE);
  if ("error" in t) throw new SearchError("Google did not accept the robot account's key.");
  const site = pickSite(await ask(t.token, "/webmasters/v3/sites"), SITE_URL);
  if (!site) throw new SearchError("Not connected yet. Add the robot email to Google Search Console with Full permission.");
  if (!site.full) throw new SearchError("The robot email needs Full permission in Google Search Console, not Restricted.");
  const sitemap = parseSitemap(await ask(t.token, `/webmasters/v3/sites/${encodeURIComponent(site.url)}/sitemaps`), SITE_URL);

  const main = STATIC_SITEMAP.map((p) => p.path);
  const d = await getSitemapData();
  const others = [...d.cities.map((c) => `/shows/city/${c}`), ...d.shows.map((s) => `/shows/${s.slug}`)].slice(0, MAX_OTHERS);
  const mainOn = await inspect(t.token, site.url, main);
  const othersOn = await inspect(t.token, site.url, others);
  return {
    sitemap,
    main: { checked: mainOn.filter((x) => x !== null).length, missing: main.filter((_, i) => mainOn[i] === false) },
    others: { checked: othersOn.filter((x) => x !== null).length, found: othersOn.filter((x) => x === true).length },
  };
}

/** Checks Google when the last check is old enough, and saves the answer for the Overview card. */
export async function checkGoogleSearch(now = new Date()) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!googleSearchConfigured() || !url || !secret) return;
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: old, error } = await db.from("google_status").select("checked_at, ok").eq("id", 1).maybeSingle();
  if (error) return console.error("google_status", error.message);
  if (!googleCheckDue(old, now.getTime())) return;

  let row: { ok: boolean; message: string | null; report?: GoogleReport };
  try {
    row = { ok: true, message: null, report: await readGoogle() };
  } catch (e) {
    // The last good report stays in the table.
    row = { ok: false, message: e instanceof SearchError ? e.message : "Google Search Console did not answer. It tries again by itself." };
    console.error("google search", row.message);
  }
  const { error: saveError } = await db.from("google_status").upsert({ id: 1, checked_at: now.toISOString(), ...row });
  if (saveError) console.error("google_status", saveError.message);
}
