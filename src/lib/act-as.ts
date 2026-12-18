import "server-only";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Act as an account (Dina, 18 Dec 2026): the super admin opens someone's dashboard without their
 * password. Their own session is kept in a cookie only the server can read, and Back to admin
 * puts it back. Changes made meanwhile are saved as the account's; the Activity log records
 * when the super admin started and stopped acting as them.
 */
export const ACT_AS_COOKIE = "cr_act_as";
export const ADMIN_SESSION_COOKIE = "cr_admin_session";
export const ACT_AS_MAX_AGE = 60 * 60 * 8;

export type ActAs = { id: string; name: string };
export type SavedAdminSession = { id: string; a: string; r: string };

/** Supabase with the secret key, server only. Null until SUPABASE_SERVICE_ROLE_KEY is set in Vercel. */
export function adminSupabase() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) return null;
  return createSupabase(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function parse<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Who the super admin is acting as right now, if anyone. */
export async function readActAs(): Promise<ActAs | null> {
  const store = await cookies();
  const act = parse<ActAs>(store.get(ACT_AS_COOKIE)?.value);
  return act && typeof act.id === "string" ? act : null;
}

export async function readSavedAdminSession(): Promise<SavedAdminSession | null> {
  const store = await cookies();
  const s = parse<SavedAdminSession>(store.get(ADMIN_SESSION_COOKIE)?.value);
  return s && typeof s.a === "string" && typeof s.r === "string" && typeof s.id === "string" ? s : null;
}

const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: ACT_AS_MAX_AGE };

export async function saveActAs(admin: SavedAdminSession, act: ActAs) {
  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, JSON.stringify(admin), cookieOptions);
  store.set(ACT_AS_COOKIE, JSON.stringify(act), cookieOptions);
}

export async function clearActAs() {
  const store = await cookies();
  store.delete(ADMIN_SESSION_COOKIE);
  store.delete(ACT_AS_COOKIE);
}
