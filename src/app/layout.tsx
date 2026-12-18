import type { Metadata, Viewport } from "next";
import { Luckiest_Guy, Nunito } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Script from "next/script";
import { Analytics } from "@/components/analytics/analytics";
import { analyticsEnabled, GA_ID } from "@/lib/analytics-events";
import { gaOptOutScript } from "@/lib/no-count";
import { TicketClickTracker } from "@/components/page-tracker";
import { consentDefaultsScript } from "@/lib/consent";
import { SITE_URL } from "@/lib/site";
import { backupImage } from "@/lib/seo";
import { VerifiedData } from "@/components/verified/verified-data";

const luckiestGuy = Luckiest_Guy({
  variable: "--font-luckiest-guy",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-nunito",
  weight: ["400", "700", "800"],
  subsets: ["latin"],
  display: "swap",
});

// Arabic letters (show titles, names) use Lalezar everywhere. This file is Google Fonts'
// Arabic part of Lalezar (open font licence), limited to Arabic letters with unicode-range
// and with no fallback font, so it can go first in the font stacks: English text still
// falls through to Nunito / Luckiest Guy, and Arabic no longer lands in their thin
// Arial fallback.
const lalezar = localFont({
  src: "./fonts/lalezar-arabic.woff2",
  variable: "--font-lalezar",
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0600-06FF, U+0750-077F, U+0870-089F, U+08A0-08FF, U+200C-200E, U+FB50-FDFF, U+FE70-FEFF",
    },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Comedy Radar Egypt: stand-up comedy shows in Cairo, Giza and Alexandria",
    template: "%s | Comedy Radar",
  },
  description:
    "If it's live and it's funny, it's on the radar. Every stand-up show in Egypt, the Middle East, Europe and the USA, in one place.",
  manifest: "/site.webmanifest",
  // Pages that set no openGraph of their own share the homepage image.
  openGraph: {
    siteName: "Comedy Radar",
    type: "website",
    locale: "en",
    images: [backupImage("page", "home", "Comedy Radar")],
  },
  // Google Search Console "HTML tag" code (the content="..." value), set in Vercel.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#2B0B4F",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${luckiestGuy.variable} ${nunito.variable} ${lalezar.variable} antialiased`}>
      <body className="min-h-screen bg-radar-purple text-white">
        {/* Google Consent Mode v2: everything denied until the visitor accepts. Runs before GA loads. */}
        {analyticsEnabled && (
          <Script id="ga-consent-defaults" strategy="beforeInteractive">
            {gaOptOutScript(GA_ID) + consentDefaultsScript()}
          </Script>
        )}
        {/* Verified seal (Dina, 2026-12-19): which pages are verified, for every name on the site. */}
        <VerifiedData>{children}</VerifiedData>
        <TicketClickTracker />
        <Analytics />
      </body>
    </html>
  );
}
