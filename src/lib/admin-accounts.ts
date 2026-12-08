/** Admin Accounts (spec 11.5 item 5): filters and labels. */

export const ACCOUNT_TYPES = [
  { value: "member", label: "Members" },
  { value: "comedian", label: "Comedians" },
  { value: "manager", label: "Managers or agents" },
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

/** The account types the super admin can set (a label only: it gives no rights). */
export const ACCOUNT_KINDS = [
  { value: "member", label: "Member" },
  { value: "comedian", label: "Comedian" },
  { value: "manager", label: "Manager or agent" },
] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number]["value"];
export const isAccountKind = (v: string): v is AccountKind => ACCOUNT_KINDS.some((k) => k.value === v);
export const accountKindLabel = (v: string) => ACCOUNT_KINDS.find((k) => k.value === v)?.label ?? "Member";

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
