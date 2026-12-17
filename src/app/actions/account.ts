"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailMatches } from "@/lib/admin-accounts";
import { removeClaimFiles, removeFolder } from "@/lib/account-delete";
import { photoError } from "@/lib/profile-server";
import { STAFF_COOKIE } from "@/lib/no-count";
import { checkDisplayName } from "@/lib/account-forms";
import { createClient } from "@/lib/supabase/server";

export type NameState = { ok?: boolean; message?: string; error?: string; name?: string };

/** A member changes the name shown on their account (their own row only, see RLS "Accounts update their own row"). */
export async function updateMyName(_prev: NameState, form: FormData): Promise<NameState> {
  const raw = form.get("name");
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  const error = checkDisplayName(name);
  if (error) return { error, message: "Please check your name.", name };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return { message: "Please sign in again.", name };

  const { error: dbError } = await supabase.from("accounts").update({ display_name: name }).eq("id", id);
  if (dbError) {
    console.error("updateMyName", dbError.message);
    return { message: "We couldn't save your name. Please try again.", name };
  }
  revalidatePath("/account");
  return { ok: true, message: "Your name is saved.", name };
}

/** The person deletes their own account (My account > Delete my account): tick + their email typed. */
export async function deleteMyAccount(form: FormData): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/signin?error=signin");
  const again = (msg: string) => redirect(`/account/delete?msg=${msg}`);
  if (form.get("confirm") !== "yes") return again("confirm");
  const email = typeof claims.email === "string" ? claims.email : "";
  const typed = form.get("email");
  if (!emailMatches(typeof typed === "string" ? typed : "", email)) return again("mismatch");

  await removeClaimFiles(claims.sub);
  const { data: result, error } = await supabase.rpc("delete_my_account", { p_email: email });
  if (error) console.error("delete_my_account", error.message);
  if (error || result !== "ok") return again(result === "protected" ? "protected" : "error");
  // The account is gone: clear this browser's session cookies too.
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(STAFF_COOKIE);
  redirect("/signin?error=deleted");
}

export type PhotoState = { ok?: boolean; message?: string; error?: string };
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** A person adds, changes or removes their profile photo (avatars/<account id>/photo-<time>.<ext>). */
export async function updateMyPhoto(_prev: PhotoState, form: FormData): Promise<PhotoState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return { message: "Please sign in again." };

  const { file, error } = photoError(form, "photo");
  if (error) return { error, message: error };
  if (!file) {
    if (form.get("remove_photo") !== "on") return { message: "Please choose a photo first." };
    const { error: dbError } = await supabase.from("accounts").update({ avatar_url: null }).eq("id", id);
    if (dbError) {
      console.error("remove photo", dbError.message);
      return { message: "We couldn't remove your photo. Please try again." };
    }
    await removeFolder("avatars", id);
    revalidatePath("/account");
    return { ok: true, message: "Your photo is removed." };
  }

  const name = `photo-${Date.now()}.${EXT[file.type]}`;
  const bucket = supabase.storage.from("avatars");
  const { error: upError } = await bucket.upload(`${id}/${name}`, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (upError) {
    console.error("upload photo", upError.message);
    return { message: "We couldn't upload your photo. Please try again." };
  }
  const url = bucket.getPublicUrl(`${id}/${name}`).data.publicUrl;
  const { error: dbError } = await supabase.from("accounts").update({ avatar_url: url }).eq("id", id);
  if (dbError) {
    console.error("save photo", dbError.message);
    return { message: "We couldn't save your photo. Please try again." };
  }
  await removeFolder("avatars", id, name); // the old photos
  revalidatePath("/account");
  return { ok: true, message: "Your photo is saved." };
}
