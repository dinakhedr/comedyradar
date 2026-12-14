import type { Metadata } from "next";
import { RadarHome } from "@/components/radar-home/radar-home";
import { SiteFooter } from "@/components/site-footer";
import { jsonLdHtml, pageOpenGraph, siteJsonLd } from "@/lib/seo";

const title = "Stand-up comedy in Cairo this month | Comedy Radar";
const description =
  "If it's live and it's funny, it's on the radar. Every stand-up show in Egypt, Egyptian comedians on tour and visiting comedians, in one place.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: pageOpenGraph("home", "Comedy Radar", description, "/"),
};

/**
 * Homepage v3, "radar and scanning" (Dina, 2026-12-12). The header sits inside the hero.
 * The previous homepage (v2) stays at /?version=oldhome (src/app/home-old).
 */
export default function HomePage() {
  return (
    <>
      {/* Who we are, for search engines: Comedy Radar + its search box (spec 12). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(siteJsonLd()) }} />
      <RadarHome />
      <SiteFooter />
    </>
  );
}
