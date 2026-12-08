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
