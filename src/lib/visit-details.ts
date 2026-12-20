/**
 * Visitor insights, part 1: the details saved with each view or ticket click.
 * Nothing here identifies a person: only where the visit came from, the kind of
 * device and the rough place (from Vercel's location headers). The IP is only
 * passed to the database to make the daily visitor code and is never stored.
 */

export const SOURCES = [
  "instagram",
  "facebook",
  "google",
  "whatsapp",
  "tiktok",
  "youtube",
  "x",
  "other_search",
  "comedy_radar",
  "other_site",
  "direct",
] as const;
export type Source = (typeof SOURCES)[number];
export type Device = "phone" | "tablet" | "computer";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};
const isHost = (host: string, domain: string) =>
  host === domain || host.endsWith(`.${domain}`);

const UTM: [RegExp, Source][] = [
  [/^(ig|instagram)/i, "instagram"],
  [/^(fb|facebook|meta)/i, "facebook"],
  [/^(wa|whatsapp)/i, "whatsapp"],
  [/^(tiktok|tt)$/i, "tiktok"],
  [/^(youtube|yt)$/i, "youtube"],
  [/^(google)/i, "google"],
  [/^(x|twitter)$/i, "x"],
];

/**
 * Where a visit came from. Order: the link's utm_source tag, then the app the
 * page was opened in (Instagram and Facebook open links in their own browser,
 * often without a referrer), then the referring site.
 */
export function sourceOf(
  referrer: string | null | undefined,
  utmSource: string | null | undefined,
  userAgent: string | null | undefined,
  ownHost: string | null | undefined,
): Source {
  const utm = (utmSource ?? "").trim();
  if (utm) {
    for (const [re, s] of UTM) if (re.test(utm)) return s;
  }
  const ua = userAgent ?? "";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";

  const host = hostOf(referrer ?? "");
  if (!host) return "direct";
  const own = (ownHost ?? "").toLowerCase().replace(/^www\./, "");
  if (own && host === own) return "comedy_radar";
  if (isHost(host, "comedyradar.net") || isHost(host, "comedyradarnetwork.vercel.app")) return "comedy_radar";
  if (isHost(host, "instagram.com")) return "instagram";
  if (isHost(host, "facebook.com") || isHost(host, "fb.com") || isHost(host, "fb.me") || isHost(host, "messenger.com"))
    return "facebook";
  if (isHost(host, "whatsapp.com") || isHost(host, "wa.me")) return "whatsapp";
  if (isHost(host, "tiktok.com")) return "tiktok";
  if (isHost(host, "youtube.com") || isHost(host, "youtu.be")) return "youtube";
  if (isHost(host, "t.co") || isHost(host, "x.com") || isHost(host, "twitter.com")) return "x";
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return "google";
  if (/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|yandex\.[a-z.]+|ecosia\.org|baidu\.com|search\.brave\.com)$/.test(host))
    return "other_search";
  return "other_site";
}

/** Phone, tablet or computer, from the browser's user agent. */
export function deviceOf(userAgent: string | null | undefined): Device {
  const ua = userAgent ?? "";
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua)) return "tablet";
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(ua)) return "phone";
  return "computer";
}

type HeaderGetter = { get(name: string): string | null };

/** Country (2 letters) and city from Vercel's location headers; null when missing. */
export function placeOf(headers: HeaderGetter): { country: string | null; city: string | null } {
  const country = (headers.get("x-vercel-ip-country") ?? "").trim().toUpperCase();
  let city = headers.get("x-vercel-ip-city") ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep as sent
  }
  city = city.trim().slice(0, 80);
  return { country: /^[A-Z]{2}$/.test(country) ? country : null, city: city || null };
}

/** The visitor's IP as Vercel passes it (first address), only to make the daily code. */
export function ipOf(headers: HeaderGetter): string | null {
  const raw =
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-forwarded-for") ??
    headers.get("x-real-ip") ??
    "";
  const ip = raw.split(",")[0]?.trim() ?? "";
  return ip ? ip.slice(0, 64) : null;
}

/** The referrer and utm_source the browser sent with the counter, or nulls. */
export function visitHints(body: unknown): { ref: string | null; utm: string | null } {
  if (!body || typeof body !== "object") return { ref: null, utm: null };
  const { ref, utm } = body as Record<string, unknown>;
  return {
    ref: typeof ref === "string" && ref ? ref.slice(0, 300) : null,
    utm: typeof utm === "string" && utm ? utm.slice(0, 40) : null,
  };
}
