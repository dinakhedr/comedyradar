import type { ProfileKind } from "@/lib/profile-forms";

/**
 * Where "Create or claim a page" lives. Creators use the Dashboard; everyone else
 * (members) stays inside My account (Dina, 8 Dec 2026).
 */
export type ClaimArea = "dashboard" | "account";

export const CLAIM_PATHS = {
  dashboard: {
    search: "/dashboard/profiles/new",
    claim: (kind: ProfileKind, slug: string) => `/dashboard/profiles/claim/${kind}/${slug}`,
    create: (kind: ProfileKind) => `/dashboard/profiles/new/${kind}`,
    list: "/dashboard/profiles",
    listLabel: "Go to my profiles",
  },
  account: {
    search: "/account/claims/new",
    claim: (kind: ProfileKind, slug: string) => `/account/claims/${kind}/${slug}`,
    create: (kind: ProfileKind) => `/account/claims/add/${kind}`,
    list: "/account/claims",
    listLabel: "Go to my claims",
  },
} as const;

export function claimArea(v: unknown): ClaimArea {
  return v === "account" ? "account" : "dashboard";
}
