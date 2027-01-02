import type { Metadata } from "next";
import { INSTAGRAM_URL, SITE_URL } from "./site";

/**
 * SEO helpers shared by the public pages, the sitemap and the backup share image.
 * Pure functions only (no database), so they can be tested.
 */

/** Size of the backup share image (the usual link-preview size). */
export const SHARE_SIZE = { width: 1200, height: 630 } as const;
/** Size of the wide show / tour poster (memory: two posters, wide 1376 × 768). */
export const WIDE_POSTER_SIZE = { width: 1376, height: 768 } as const;

export type ShareKind = "page" | "show" | "tour" | "venue" | "comedian" | "group";
export const SHARE_KINDS: readonly ShareKind[] = ["page", "show", "tour", "venue", "comedian", "group"];

/** Fixed pages that use the backup share image, with their title and line. */
export const SHARE_PAGES = {
  home: { title: "If it's live and it's funny, it's on the radar", sub: "Stand-up comedy in Egypt, the Middle East, Europe and the USA" },
  shows: { title: "All comedy shows", sub: "Stand-up shows in Egypt, the Middle East, Europe and the USA" },
  tours: { title: "Comedy tours", sub: "Egyptian comedians on tour and visiting acts" },
  comedians: { title: "Comedians", sub: "Stand-up comedians on the radar" },
  groups: { title: "Comedy groups", sub: "Comedy groups and clubs on the radar" },
  venues: { title: "Comedy venues", sub: "Where the shows happen" },
  about: { title: "About Comedy Radar", sub: "If it's live and it's funny, it's on the radar" },
  faq: { title: "FAQ", sub: "Questions about Comedy Radar" },
  contact: { title: "Contact us", sub: "Tell us about a show or say hello" },
  "for-comedians": { title: "For comedians", sub: "Put your shows on the radar" },
  terms: { title: "Terms of use", sub: "Comedy Radar" },
  privacy: { title: "Privacy policy", sub: "Comedy Radar" },
} as const;
export type SharePage = keyof typeof SHARE_PAGES;

export function isSharePage(key: string): key is SharePage {
  return Object.prototype.hasOwnProperty.call(SHARE_PAGES, key);
}

/** Address of the backup share image for a page, e.g. /og/venue/room-art-space. */
export function sharePath(kind: ShareKind, slug: string): string {
  return `/og/${kind}/${encodeURIComponent(slug)}`;
}

type OgImage = { url: string; width?: number; height?: number; alt: string };

/** The backup share image, as an Open Graph image entry. */
export function backupImage(kind: ShareKind, slug: string, alt: string): OgImage {
  return { url: sharePath(kind, slug), ...SHARE_SIZE, alt };
}

/** The wide poster when there is one, otherwise the backup share image. */
export function posterOrBackup(poster: string | null | undefined, kind: ShareKind, slug: string, alt: string): OgImage {
  return poster ? { url: poster, ...WIDE_POSTER_SIZE, alt } : backupImage(kind, slug, alt);
}

/**
 * Open Graph data for a fixed page. Next.js replaces the whole openGraph object
 * from the layout when a page sets one, so every page passes the shared fields again.
 */
export function pageOpenGraph(
  key: SharePage,
  title: string,
  description: string,
  path: string,
): NonNullable<Metadata["openGraph"]> {
  return {
    siteName: "Comedy Radar",
    type: "website",
    locale: "en",
    url: path,
    title,
    description,
    images: [backupImage("page", key, SHARE_PAGES[key].title)],
  };
}

/** Open Graph data for a detail page (show, tour, comedian, group, venue). */
export function detailOpenGraph(
  path: string,
  title: string,
  description: string,
  image: OgImage,
  type: "website" | "profile" = "website",
): NonNullable<Metadata["openGraph"]> {
  return { siteName: "Comedy Radar", type, locale: "en", url: path, title, description, images: [image] };
}

const ARABIC = /[؀-ۿݐ-ݿࡰ-࢟ࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** True when the text has Arabic letters. */
export function hasArabic(text: string | null | undefined): boolean {
  return !!text && ARABIC.test(text);
}

/** lang="ar" for Arabic titles, so search engines and screen readers know the language. */
export function langOf(text: string | null | undefined): "ar" | undefined {
  return hasArabic(text) ? "ar" : undefined;
}

/**
 * A name with its Arabic form in brackets, for page titles and descriptions, so
 * searches in Arabic letters find the page: "Mohamed Helmy (محمد حلمي)".
 */
export function nameWithArabic(name: string, nameAr: string | null | undefined): string {
  const ar = nameAr?.trim();
  return ar && ar !== name.trim() ? `${name} (${ar})` : name;
}

/**
 * Show page title (spec 12, extended 2026-12-18): the show's own name first when it is
 * more than the headliner's name, then "[Comedian] live in [City], [Date]".
 */
export function showPageTitle(showTitle: string, headliner: string | null | undefined, city: string, date: string): string {
  if (!headliner) return `${showTitle}: ${city}, ${date}`;
  const live = `${headliner} live in ${city}, ${date}`;
  const t = showTitle.trim();
  const sameAsHeadliner = t.toLowerCase() === headliner.trim().toLowerCase();
  return t && !sameAsHeadliner ? `${t}: ${live}` : live;
}

/**
 * Search title and description lengths (SEO tidy-up, 2026-12-24). Google shows about
 * 60 characters of a title, and the layout adds " | Comedy Radar" (15), so a page's own
 * part of the title gets 45. Descriptions read best at 120 to 160 characters.
 */
export const TITLE_MAX = 45;
export const DESCRIPTION_MIN = 120;
export const DESCRIPTION_MAX = 160;

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * The first title option that fits in TITLE_MAX characters. Pass the options from
 * fullest to shortest; when none fits, the shortest one is used as it is.
 */
export function fitTitle(...options: Array<string | null | undefined | false>): string {
  const list = options.filter((o): o is string => !!o && !!o.trim()).map(squash);
  if (!list.length) return "";
  return list.find((t) => t.length <= TITLE_MAX) ?? list.reduce((a, b) => (b.length < a.length ? b : a));
}

/** Text cut to at most `max` characters on a word boundary, with "…" when it was cut. */
export function clipText(text: string, max = DESCRIPTION_MAX): string {
  const t = squash(text);
  if (t.length <= max) return t;
  const room = t.slice(0, max - 1);
  const lastSpace = room.lastIndexOf(" ");
  const cut = lastSpace > max * 0.6 ? room.slice(0, lastSpace) : room;
  return `${cut.replace(/[\s,;:.!?\-–—(]+$/u, "")}…`;
}

/**
 * A search description: the page's own text (bio, about) when it is long enough,
 * otherwise that text followed by the standard sentence, cut on a word at 160.
 */
export function metaDescription(own: string | null | undefined, standard: string): string {
  const text = own ? squash(own) : "";
  if (text.length >= DESCRIPTION_MIN) return clipText(text);
  if (!text) return clipText(standard);
  const ended = /[.!?…]$/.test(text) ? text : `${text}.`;
  return clipText(`${ended} ${standard}`);
}

/** "Comedy Radar" as an organisation and as a website with a search box (homepage JSON-LD). */
export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "Comedy Radar",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      email: "comedyradarnetwork@gmail.com",
      sameAs: [INSTAGRAM_URL],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Comedy Radar",
      url: SITE_URL,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

/** BreadcrumbList JSON-LD: crumbs from the home page down, paths relative to the site. */
export function breadcrumbJsonLd(crumbs: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path}`,
    })),
  };
}

/** ItemList JSON-LD for a list page: the pages it links to, in the order shown. */
export function itemListJsonLd(name: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: `${SITE_URL}${it.path}`,
    })),
  };
}

/** JSON for a <script type="application/ld+json">, safe to put inside HTML. */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** How long past shows stay in the sitemap (people still search for a show after it). */
export const PAST_SHOW_DAYS = 90;

/** The cut-off date: shows that started before it are left out of the sitemap. */
export function pastShowCutoff(now: Date): Date {
  return new Date(now.getTime() - PAST_SHOW_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Private areas search engines should not crawl. Sign in, password and search
 * pages stay crawlable on purpose: they carry noindex, which Google only sees
 * when it may open them.
 */
export const ROBOTS_DISALLOW = [
  "/account",
  "/admin",
  "/dashboard",
  "/api/",
  "/auth/",
  "/claim/",
  "/team/",
  // Filtered List and Calendar addresses (?month=, ?day=, ?in=, ?city=…): endless
  // combinations a crawler can walk, each a full server render. Their canonical is
  // the bare page, which stays open (CPU spike, 2026-12-16).
  "/shows?",
  "/shows/calendar?",
  // Filtered city addresses (/shows/city/cairo?when=…): same endless combinations;
  // Search Console listed 47 of them. The plain city page stays open (usage task, 2026-12-24).
  "/shows/city/*?",
];

/**
 * AI training robots kept off the whole site (Dina, 2026-12-16): GPTBot and
 * meta-externalagent made ~74K requests in one day and pushed the Vercel team over
 * its CPU limit. Search and assistant robots (Googlebot, OAI-SearchBot,
 * ChatGPT-User) are not on this list. The Vercel firewall also denies AI crawlers.
 */
export const BLOCKED_AI_BOTS = ["GPTBot", "meta-externalagent", "CCBot", "Bytespider"];

/**
 * SEO tool robots kept off the whole site (usage task, 2026-12-24): SE Ranking's
 * backlink robot made 1,400 of 5,700 requests in one day from a Hetzner data centre,
 * using Vercel CPU for pages that bring no visitors. They count links for paid SEO
 * tools; Google, Bing and other search engines are not on this list.
 */
export const BLOCKED_SEO_TOOL_BOTS = ["SERankingBacklinksBot", "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot"];

/** Fixed public pages in the sitemap: path, how often it changes and its weight. */
export const STATIC_SITEMAP: { path: string; changeFrequency: "daily" | "weekly" | "monthly" | "yearly"; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/shows", changeFrequency: "daily", priority: 0.9 },
  { path: "/shows/calendar", changeFrequency: "daily", priority: 0.7 },
  { path: "/tours", changeFrequency: "daily", priority: 0.8 },
  { path: "/comedians", changeFrequency: "weekly", priority: 0.8 },
  { path: "/groups", changeFrequency: "weekly", priority: 0.7 },
  { path: "/venues", changeFrequency: "weekly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.4 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.4 },
  { path: "/for-comedians", changeFrequency: "monthly", priority: 0.4 },
  { path: "/contact", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.1 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.1 },
];

/**
 * HTTP Link header naming the main (canonical) address of a city page, or null for any other path.
 *
 * Filtered city addresses such as /shows/city/frankfurt?comedian=x&lang=english show
 * the same page as /shows/city/frankfurt. The page's own canonical tag comes from
 * generateMetadata, which Next.js streams into the <body> for Googlebot, and Search
 * Console counted 47 filtered city addresses as "Duplicate without user-selected
 * canonical" (2026-12-20). Google also reads a canonical from this header, which every
 * crawler gets before any HTML. Visitors see no change.
 */
export function cityCanonicalLinkHeader(pathname: string, siteUrl: string): string | null {
  const match = /^\/shows\/city\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(pathname);
  if (!match) return null;
  return `<${siteUrl.replace(/\/$/, "")}/shows/city/${match[1]}>; rel="canonical"`;
}

/**
 * Main address for Google of the All comedians list (/comedians). The list shows 24
 * comedians a page, so page 2 onward (/comedians?page=2) is a page of its own and
 * names itself; Google then reads it and the profiles it links to (Dina, 2027-01-02:
 * most of the 320 "Discovered - currently not indexed" pages were comedian profiles).
 * Every other filtered address (search, show, country, letter, sort) names the plain
 * /comedians page. Sent as an HTTP header like the city pages, because the page's
 * metadata cannot see the address. Visitors see no change.
 */
export function comediansCanonicalLinkHeader(pathname: string, search: URLSearchParams, siteUrl: string): string | null {
  if (!/^\/comedians\/?$/.test(pathname)) return null;
  const base = `${siteUrl.replace(/\/$/, "")}/comedians`;
  const keys = [...new Set(search.keys())];
  const rawPage = search.get("page") ?? "";
  const page = /^[1-9][0-9]{0,2}$/.test(rawPage) ? Number(rawPage) : 1;
  const onlyPage = keys.length === 1 && keys[0] === "page" && search.getAll("page").length === 1;
  const href = onlyPage && page > 1 && page <= 500 ? `${base}?page=${page}` : base;
  return `<${href}>; rel="canonical"`;
}
