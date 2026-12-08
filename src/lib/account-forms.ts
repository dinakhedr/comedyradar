/** Rules for the member's own account page (/account). */

export const NAME_MIN = 2;
export const NAME_MAX = 80;

/** An error message for the display name, or null when it is fine. */
export function checkDisplayName(name: string): string | null {
  const n = name.trim();
  if (n.length < NAME_MIN) return "Please enter your name.";
  if (n.length > NAME_MAX) return "Please use a shorter name.";
  return null;
}

/** Where a signed-in account lands when it opens /dashboard (members without pages go to their account). */
export function dashboardHome(a: { profiles: number; invites: number; isSuperAdmin: boolean }): "/dashboard" | "/account" {
  return a.profiles > 0 || a.invites > 0 || a.isSuperAdmin ? "/dashboard" : "/account";
}

/** What deleting an account removes, and what stays (shown on both confirm pages). */
export const DELETED_ITEMS = [
  "Sign-in, email, password and name",
  "Phone number and account settings",
  "Page access, team invites and claims, with any claim documents (files)",
  "Requests they sent or got",
  "Messages sent through Contact with the same email",
  "Newsletter sign-up with the same email",
] as const;
export const KEPT_ITEMS = [
  "Public comedian and group pages and their shows, which belong to the comedians",
  "Activity log entries, shown as “Deleted account”",
  "Visit and ticket-click counts (never linked to a person)",
] as const;

export const DELETE_ERRORS: Record<string, string> = {
  confirm: "Please tick the box first.",
  mismatch: "The email doesn't match. Please type it exactly.",
  protected: "Super admin accounts can't be deleted here.",
  error: "We couldn't delete the account. Please try again.",
};
