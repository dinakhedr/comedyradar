/**
 * Leaving the super admin out of the site's counters (page views, ticket clicks,
 * Spotlight views and clicks, and Google Analytics).
 * - Signed in as super admin: /api/track checks the session and counts nothing.
 * - "Don't count this device" (Admin Settings > My visits): a long-lived cookie, so
 *   a phone or laptop stays uncounted after signing out.
 * - cr-staff: a browser-session cookie set while the super admin is signed in, so
 *   Google Analytics can be switched off before it loads.
 */

/** Set by the "Don't count this device" switch. */
export const NO_COUNT_COOKIE = "cr-no-count";
/** Set while the super admin is signed in; removed on sign out. */
export const STAFF_COOKIE = "cr-staff";
/** Browsers keep a cookie at most 400 days. */
export const NO_COUNT_MAX_AGE = 400 * 24 * 60 * 60;

const has = (cookieHeader: string | null | undefined, name: string) =>
  !!cookieHeader &&
  cookieHeader.split(";").some((part) => part.trim() === `${name}=1`);

/** True when this device was marked "Don't count this device". */
export const deviceSkipped = (cookieHeader: string | null | undefined) =>
  has(cookieHeader, NO_COUNT_COOKIE);

/** True when the browser says nothing should be counted (device switch or signed-in super admin). */
export const skipsCounting = (cookieHeader: string | null | undefined) =>
  deviceSkipped(cookieHeader) || has(cookieHeader, STAFF_COOKIE);

/** True when the request carries a Supabase sign-in cookie (sb-<ref>-auth-token, maybe split in .0/.1 parts). */
export const hasAuthCookie = (cookieHeader: string | null | undefined) =>
  !!cookieHeader && /(^|;\s*)sb-[^=;]*-auth-token(\.\d+)?=/.test(cookieHeader);

/** Inline script (runs before Google Analytics loads) that turns GA off for an uncounted browser. */
export function gaOptOutScript(gaId: string): string {
  const flag = JSON.stringify(`ga-disable-${gaId}`);
  return `try{if(/(^|;\\s*)(${NO_COUNT_COOKIE}|${STAFF_COOKIE})=1(;|$)/.test(document.cookie)){window[${flag}]=true;}}catch(e){}`;
}
