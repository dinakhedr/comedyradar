import type { NextConfig } from "next";

/** The Supabase project's host, for the picture resizing allow list. */
function supabaseHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "*.supabase.co";
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The social image routes read their TTF fonts, the logo and the country flags from disk.
  outputFileTracingIncludes: {
    "/api/admin/social/**": [
      "./assets/fonts/**",
      "./public/brand/logos/comedy-radar-horizontal-dark.svg",
      "./node_modules/flag-icons/flags/4x3/**",
    ],
    // The backup share image (/og/[kind]/[slug]) uses the same fonts and logo.
    "/og/**": ["./assets/fonts/**", "./public/brand/logos/comedy-radar-horizontal-dark.svg"],
    // Flag pictures on the public site (/flags/sy.svg).
    "/flags/**": ["./node_modules/flag-icons/flags/4x3/**"],
  },
  // Pictures from Supabase Storage are resized and cached by Vercel (src/lib/image-url.ts, 2026-12-18):
  // the Supabase Free plan's 5 GB picture traffic ran out in December 2026.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost(),
        pathname: "/storage/v1/object/public/**",
      },
    ],
    // Keep in step with LARGE_WIDTHS / SMALL_WIDTHS / IMAGE_QUALITY in src/lib/image-url.ts.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [96, 256, 384],
    qualities: [75],
    formats: ["image/webp"],
    // Uploaded files never change (every upload gets a new name), so copies can be kept for 31 days.
    minimumCacheTTL: 2678400,
  },
  experimental: {
    // Show and tour forms send up to two posters at once. The default 1 MB made
    // saving fail with an Error 500 (2026-11-27). Vercel accepts up to 4.5 MB;
    // the forms also shrink big posters in the browser before sending.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // The previous homepage stays reachable as a draft (Dina, 2026-12-12).
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", has: [{ type: "query", key: "version", value: "oldhome" }], destination: "/home-old" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  // Admin Profiles was split into Comedians and Groups: old links still work.
  async redirects() {
    return [
      { source: "/admin/profiles/edit/comedian/:id", destination: "/admin/comedians/:id/edit", permanent: false },
      { source: "/admin/profiles/edit/group/:id", destination: "/admin/groups/:id/edit", permanent: false },
      { source: "/admin/profiles", has: [{ type: "query", key: "kind", value: "group" }], destination: "/admin/groups", permanent: false },
      { source: "/admin/profiles", destination: "/admin/comedians", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
