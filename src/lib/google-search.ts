/**
 * Google card on the admin Overview: the pure pieces that read Google Search
 * Console's answers. The server side lives in google-search-server.ts.
 */

export type GoogleReport = {
  /** Null when Search Console has no sitemap for the site. */
  sitemap: { read_at: string | null; errors: number } | null;
  /** The menu and info pages: how many Google answered about, and the ones it does not show. */
  main: { checked: number; missing: string[] };
  /** City pages and upcoming shows, for information only (new pages take Google days or weeks). */
  others: { checked: number; found: number };
};
export type GoogleStatus = { checked_at: string; ok: boolean; message: string | null; report: GoogleReport | null };

const list = (body: unknown, key: string): Record<string, unknown>[] => {
  const v = body && typeof body === "object" ? (body as Record<string, unknown>)[key] : null;
  return Array.isArray(v) ? v.filter((x) => !!x && typeof x === "object") : [];
};

/** Our site in GET /webmasters/v3/sites: the whole-domain property, else the exact address. Null when not shared with the robot. */
export function pickSite(body: unknown, siteUrl: string): { url: string; full: boolean } | null {
  const domain = `sc-domain:${new URL(siteUrl).hostname.replace(/^www\./, "")}`;
  const sites = list(body, "siteEntry").filter((s) => s.permissionLevel !== "siteUnverifiedUser");
  const site = sites.find((s) => s.siteUrl === domain) ?? sites.find((s) => s.siteUrl === `${siteUrl}/`);
  return site ? { url: String(site.siteUrl), full: site.permissionLevel === "siteOwner" || site.permissionLevel === "siteFullUser" } : null;
}

/** Our sitemap.xml in GET …/sitemaps. Google sends the error count as text. */
export function parseSitemap(body: unknown, siteUrl: string): GoogleReport["sitemap"] {
  const s = list(body, "sitemap").find((x) => x.path === `${siteUrl}/sitemap.xml`);
  if (!s) return null;
  return { read_at: typeof s.lastDownloaded === "string" ? s.lastDownloaded : null, errors: Number(s.errors) || 0 };
}

/** True when the page is on Google, false when it is not, null when the answer can't be read. */
export function isOnGoogle(body: unknown): boolean | null {
  const verdict = (body as { inspectionResult?: { indexStatusResult?: { verdict?: unknown } } } | null)?.inspectionResult?.indexStatusResult?.verdict;
  return typeof verdict === "string" && verdict !== "VERDICT_UNSPECIFIED" ? verdict === "PASS" : null;
}

/** Google's refusals in plain words. */
export function searchError(status: number, body: unknown): string {
  const msg = String((body as { error?: { message?: unknown } } | null)?.error?.message ?? "");
  if (status === 403 && /has not been used|disabled/i.test(msg)) return "Turn on the Google Search Console API in Google Cloud.";
  if (status === 403) return "Google Search Console refused access. Give the robot email Full permission.";
  if (status === 429) return "Google asked us to slow down. It tries again by itself.";
  return `Google Search Console could not be read (${status}).`;
}

/** Checked once a day; a check that failed is tried again after 10 minutes. */
export function googleCheckDue(s: Pick<GoogleStatus, "checked_at" | "ok"> | null, now = Date.now()) {
  return !s || now - Date.parse(s.checked_at) > (s.ok ? 20 * 3_600_000 : 10 * 60_000);
}
