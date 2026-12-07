/**
 * Google Analytics card on admin Insights: pure helpers (key parsing, report
 * parsing, labels). The server calls live in ga-server.ts.
 */

export type GaKey = { client_email: string; private_key: string };
export type GaRow = { key: string; value: number };
export type GaReport = {
  users: number;
  sessions: number;
  views: number;
  avgSeconds: number;
  channels: GaRow[];
  pages: GaRow[];
};
export type GaResult = { ok: true; report: GaReport } | { ok: false; message: string };

/** The service account key from Vercel: the JSON file pasted as is, or base64 of it. */
export function parseGaKey(raw: string | undefined): GaKey | null {
  const text = raw?.trim();
  if (!text) return null;
  const tryJson = (s: string) => {
    try {
      const v = JSON.parse(s) as Partial<GaKey>;
      if (typeof v.client_email === "string" && typeof v.private_key === "string" && v.private_key.includes("PRIVATE KEY")) {
        return { client_email: v.client_email, private_key: v.private_key.replace(/\\n/g, "\n") };
      }
    } catch {
      /* not JSON */
    }
    return null;
  };
  return tryJson(text) ?? tryJson(Buffer.from(text, "base64").toString("utf8"));
}

/** A GA property id is a plain number (not the G-XXXX measurement id). */
export const parsePropertyId = (raw: string | undefined) => {
  const v = raw?.trim().replace(/^properties\//, "") ?? "";
  return /^\d{5,15}$/.test(v) ? v : null;
};

type ApiReport = {
  rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
};

const n = (v: string | undefined) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

const rowsOf = (r: ApiReport | undefined): GaRow[] =>
  (r?.rows ?? [])
    .map((row) => ({ key: row.dimensionValues?.[0]?.value ?? "", value: n(row.metricValues?.[0]?.value) }))
    .filter((row) => row.key && row.key !== "(not set)" && row.value > 0);

/** Reads the batchRunReports answer: [totals, channels, pages]. */
export function parseGaReports(body: unknown): GaReport | null {
  const reports = (body as { reports?: ApiReport[] } | null)?.reports;
  if (!Array.isArray(reports) || reports.length < 3) return null;
  const t = reports[0].rows?.[0]?.metricValues ?? [];
  return {
    users: n(t[0]?.value),
    sessions: n(t[1]?.value),
    views: n(t[2]?.value),
    avgSeconds: Math.round(n(t[3]?.value)),
    channels: rowsOf(reports[1]),
    pages: rowsOf(reports[2]),
  };
}

/** GA filter that leaves out admin panel pages (/admin...), used unless the admin switch is on. */
export const NO_ADMIN_FILTER = {
  notExpression: { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/admin" } } },
};

/** The batchRunReports body: [totals, channels, top pages], with admin pages left out unless includeAdmin. */
export function gaReportsBody(from: string, to: string, includeAdmin: boolean) {
  const dateRanges = [{ startDate: from, endDate: to }];
  const filter = includeAdmin ? {} : { dimensionFilter: NO_ADMIN_FILTER };
  const top = (dimension: string, metric: string) => ({
    dateRanges,
    dimensions: [{ name: dimension }],
    metrics: [{ name: metric }],
    orderBys: [{ metric: { metricName: metric }, desc: true }],
    limit: 8,
    ...filter,
  });
  return {
    requests: [
      { dateRanges, metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }, { name: "averageSessionDuration" }], ...filter },
      top("sessionDefaultChannelGroup", "sessions"),
      top("pagePath", "screenPageViews"),
    ],
  };
}

/** ?ga=all on /admin/insights shows admin pages in the GA card too. */
export const gaIncludesAdmin = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) === "all";

/** 85 -> "1m 25s", 40 -> "40s". */
export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m}m ${s % 60}s` : `${m}m`;
}

/** "/" -> "Homepage", others stay as their path. */
export const pageLabel = (path: string) => (path === "/" ? "Homepage" : path);

/** A short, safe message for the card from a Google error (never echoes keys). */
export function gaError(status: number, body: unknown) {
  if (status === 403) return "Google Analytics refused access. Check that the robot email is added as Viewer in Property access management, and that the Google Analytics Data API is enabled.";
  if (status === 404 || status === 400) return "Google Analytics did not find this property. Check GA_PROPERTY_ID (the number in Property details, not the G- id).";
  const msg = (body as { error?: { message?: string }; error_description?: string } | null)?.error?.message ?? (body as { error_description?: string } | null)?.error_description;
  return `Google Analytics could not be read (${status}${msg ? `: ${String(msg).replace(/[A-Za-z0-9_\-]{40,}/g, "…").slice(0, 160)}` : ""}).`;
}
