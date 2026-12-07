import "server-only";
import { createSign } from "node:crypto";
import { gaError, parseGaKey, parseGaReports, parsePropertyId, type GaKey, type GaResult } from "@/lib/ga";

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

let cached: { email: string; token: string; until: number } | null = null;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

/** A short-lived Google access token for the service account (signed JWT, no extra package). */
async function accessToken(key: GaKey): Promise<{ token: string } | { error: string }> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.email === key.client_email && cached.until > now + 60) return { token: cached.token };
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }));
  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(key.private_key, "base64url");
  } catch {
    return { error: "The GA_SERVICE_ACCOUNT_KEY in Vercel is not a valid key file. Paste the whole downloaded JSON file again." };
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claims}.${signature}` }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
  if (!res.ok || !body?.access_token) return { error: gaError(res.status, body) };
  cached = { email: key.client_email, token: body.access_token, until: now + (body.expires_in ?? 3600) };
  return { token: body.access_token };
}

/** Visitors, sessions, views, time on site, channels and top pages for from..to (YYYY-MM-DD). Null when not set up. */
export async function getGaReport(from: string, to: string): Promise<GaResult | null> {
  const property = parsePropertyId(process.env.GA_PROPERTY_ID);
  const key = parseGaKey(process.env.GA_SERVICE_ACCOUNT_KEY);
  if (!property && !key && !process.env.GA_PROPERTY_ID && !process.env.GA_SERVICE_ACCOUNT_KEY) return null;
  if (!property) return { ok: false, message: "GA_PROPERTY_ID in Vercel should be the number from Property details (not the G- id)." };
  if (!key) return { ok: false, message: "GA_SERVICE_ACCOUNT_KEY in Vercel should be the whole downloaded JSON key file." };
  try {
    const t = await accessToken(key);
    if ("error" in t) return { ok: false, message: t.error };
    const dateRanges = [{ startDate: from, endDate: to }];
    const top = (dimension: string, metric: string) => ({
      dateRanges,
      dimensions: [{ name: dimension }],
      metrics: [{ name: metric }],
      orderBys: [{ metric: { metricName: metric }, desc: true }],
      limit: 8,
    });
    const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:batchRunReports`, {
      method: "POST",
      headers: { authorization: `Bearer ${t.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        requests: [
          { dateRanges, metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }, { name: "averageSessionDuration" }] },
          top("sessionDefaultChannelGroup", "sessions"),
          top("pagePath", "screenPageViews"),
        ],
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, message: gaError(res.status, body) };
    const report = parseGaReports(body);
    return report ? { ok: true, report } : { ok: false, message: "Google Analytics sent an answer we could not read." };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, message: timeout ? "Google Analytics took too long to answer. Reload the page to try again." : "Google Analytics could not be reached. Reload the page to try again." };
  }
}
