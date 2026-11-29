import type { MetadataRoute } from "next";
import { getSitemapData } from "@/lib/data/sitemap";
import { STATIC_SITEMAP } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/**
 * sitemap.xml: every public page, built from the database (spec 12).
 * Google reads it to find shows, tours, comedians, groups and venues.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const d = await getSitemapData();
  const at = (path: string) => `${SITE_URL}${path}`;
  const row = (prefix: string, changeFrequency: "daily" | "weekly", priority: number) =>
    (r: { slug: string; updated_at?: string | null }): MetadataRoute.Sitemap[number] => ({
      url: at(`${prefix}/${r.slug}`),
      ...(r.updated_at ? { lastModified: r.updated_at } : {}),
      changeFrequency,
      priority,
    });
  return [
    ...STATIC_SITEMAP.map((p) => ({ url: at(p.path === "/" ? "" : p.path), changeFrequency: p.changeFrequency, priority: p.priority })),
    ...d.cities.map((c) => ({ url: at(`/shows/city/${c}`), changeFrequency: "daily" as const, priority: 0.7 })),
    ...d.shows.map(row("/shows", "daily", 0.8)),
    ...d.tours.map(row("/tours", "daily", 0.8)),
    ...d.comedians.map(row("/comedians", "weekly", 0.7)),
    ...d.groups.map(row("/groups", "weekly", 0.6)),
    ...d.venues.map(row("/venues", "weekly", 0.5)),
  ];
}
