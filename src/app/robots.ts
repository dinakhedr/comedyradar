import type { MetadataRoute } from "next";
import { BLOCKED_AI_BOTS, BLOCKED_SEO_TOOL_BOTS, ROBOTS_DISALLOW } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/** robots.txt: crawl the public site, skip private areas, keep AI training robots out, and here is the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ROBOTS_DISALLOW },
      // AI training robots: keep out entirely (CPU spike, 2026-12-16).
      { userAgent: BLOCKED_AI_BOTS, disallow: "/" },
      // SEO tool robots (SE Ranking and similar): keep out entirely (CPU, 2026-12-24).
      { userAgent: BLOCKED_SEO_TOOL_BOTS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
