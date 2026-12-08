/** Admin Accounts (spec 11.5 item 5): filters and labels. */

export const ACCOUNT_TYPES = [
  { value: "member", label: "Members" },
  { value: "moderator", label: "Moderators" },
  { value: "manager", label: "Managers" },
  { value: "team", label: "Team members" },
] as const;

export const ACCOUNT_STATUSES = [
  { value: "active", label: "Active" },
  { value: "unconfirmed", label: "Email not confirmed" },
  { value: "suspended", label: "Suspended" },
] as const;

export const ACCOUNT_ACTIONS = ["signout", "suspend", "unsuspend"] as const;
export type AccountAction = (typeof ACCOUNT_ACTIONS)[number];

export const accountTypeOf = (v?: string) =>
  ACCOUNT_TYPES.some((t) => t.value === v) ? (v as string) : "";
export const accountStatusOf = (v?: string) =>
  ACCOUNT_STATUSES.some((t) => t.value === v) ? (v as string) : "";
export const isAccountAction = (v: string): v is AccountAction =>
  (ACCOUNT_ACTIONS as readonly string[]).includes(v);

/**
 * What an account is, from its pages (roles plan part 2, Dina 8 Dec 2026): Manager on any page,
 * only Moderator, or no pages (Member). There is no account type to set any more.
 */
export const ACCOUNT_ROLES = { member: "Member", moderator: "Moderator", manager: "Manager" } as const;
export type AccountRole = keyof typeof ACCOUNT_ROLES;
export const accountRoleLabel = (v: string) => ACCOUNT_ROLES[v as AccountRole] ?? "Member";

/** Phone as saved: digits, spaces, +, -, ( ) only, at most 30 characters; "" clears it. null = not valid. */
export function cleanPhone(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, " ");
  if (!v) return "";
  if (v.length > 30 || !/^\+?[0-9 ()-]{6,}$/.test(v)) return null;
  return v;
}

/** The typed email matches the account's email (confirm step before deleting). */
export const emailMatches = (typed: string, email: string | null | undefined) =>
  !!email && typed.trim().toLowerCase() === email.trim().toLowerCase();

/** "Email", "Google" … from the Supabase sign-up provider. */
export function signUpMethod(provider: string | null | undefined): string {
  const p = (provider ?? "email").toLowerCase();
  if (p === "email") return "Email and password";
  return p.charAt(0).toUpperCase() + p.slice(1);
}
