import type { Metadata } from "next";
import { RadarHome } from "@/components/radar-home/radar-home";
import { SiteFooter } from "@/components/site-footer";
import { jsonLdHtml, pageOpenGraph, siteJsonLd } from "@/lib/seo";

// Brand first, then the words people search for (SEO task, 2026-12-18).
const title = "Comedy Radar Egypt: stand-up comedy shows in Cairo, Giza and Alexandria";
const description =
  "Stand-up comedy shows in Egypt and abroad: dates, venues and tickets in Cairo, Giza and Alexandria, plus shows across the Gulf, the Levant and Europe.";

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
