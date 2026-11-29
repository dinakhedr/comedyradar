import type { MetadataRoute } from "next";
import { ROBOTS_DISALLOW } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/** robots.txt: crawl the public site, skip private areas, and here is the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ROBOTS_DISALLOW },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
