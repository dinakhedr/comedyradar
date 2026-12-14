import type { NextConfig } from "next";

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
