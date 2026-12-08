import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Removes an account's files before it is erased: claim documents (private bucket
 * "claim-documents") and profile photos (bucket "avatars"), folder <account id>/. Uses the secret key on the server
 * only: storage files can only be deleted through the Storage API.
 * Returns false when the files could not be checked (the deletion still goes on).
 */
export async function removeClaimFiles(accountId: string): Promise<boolean> {
  const [claims, photos] = await Promise.all([removeFolder("claim-documents", accountId), removeFolder("avatars", accountId)]);
  return claims && photos;
}

/** Removes every file in <bucket>/<account id>/ (claim documents, profile photos). */
export async function removeFolder(bucketName: "claim-documents" | "avatars", accountId: string, keep?: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error("removeClaimFiles: SUPABASE_SECRET_KEY is not set");
    return false;
  }
  const db = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = db.storage.from(bucketName);
  const { data, error } = await bucket.list(accountId, { limit: 1000 });
  if (error) {
    console.error("removeClaimFiles list", error.message);
    return false;
  }
  const paths = (data ?? []).filter((f) => f.id && f.name !== keep).map((f) => `${accountId}/${f.name}`);
  if (paths.length === 0) return true;
  const { error: rmError } = await bucket.remove(paths);
  if (rmError) console.error("removeClaimFiles remove", rmError.message);
  return !rmError;
}
