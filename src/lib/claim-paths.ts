import type { ClaimKind, ProfileKind } from "@/lib/profile-forms";

/**
 * Where "Create or claim a page" lives. Creators use the Dashboard; everyone else
 * (members) stays inside My account (Dina, 8 Dec 2026).
 */
export type ClaimArea = "dashboard" | "account";

export const CLAIM_PATHS = {
  dashboard: {
    search: "/dashboard/profiles/new",
    claim: (kind: ClaimKind, slug: string) => `/dashboard/profiles/claim/${kind}/${slug}`,
    create: (kind: ProfileKind) => `/dashboard/profiles/new/${kind}`,
    list: "/dashboard/profiles",
    listLabel: "Go to my profiles",
  },
  account: {
    search: "/account/claims/new",
    claim: (kind: ClaimKind, slug: string) => `/account/claims/${kind}/${slug}`,
    create: (kind: ProfileKind) => `/account/claims/add/${kind}`,
    list: "/account/claims",
    listLabel: "Go to my claims",
  },
} as const;

export function claimArea(v: unknown): ClaimArea {
  return v === "account" ? "account" : "dashboard";
}

const PUBLIC_DIR: Record<ClaimKind, string> = { comedian: "comedians", group: "groups", venue: "venues" };

/** The public page of a comedian, group or venue. */
export function publicPagePath(kind: ClaimKind, slug: string): string {
  return `/${PUBLIC_DIR[kind]}/${slug}`;
}

/** "Claim a comedian", "Claim a club", "Claim a venue" … above the claim form. */
export function claimHeading(kind: ClaimKind, groupKind?: "group" | "club" | "organiser" | null): string {
  if (kind === "group") return groupKind === "organiser" ? "Claim an organiser" : `Claim a ${groupKind ?? "group"}`;
  return `Claim a ${kind}`;
}
