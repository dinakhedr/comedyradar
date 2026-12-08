import "server-only";
import { cacheLife } from "next/cache";

/**
 * Is "Continue with Google" switched on in Supabase (Auth > Sign In / Providers > Google)?
 * Reads Supabase's public auth settings, so the button only shows once Dina has
 * finished the Google setup. Checked again every few minutes.
 */
export async function googleSignInOn(): Promise<boolean> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    if (!res.ok) return false;
    const body = (await res.json()) as { external?: Record<string, unknown> };
    return body.external?.google === true;
  } catch {
    return false;
  }
}
