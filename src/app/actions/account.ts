"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { emailMatches } from "@/lib/admin-accounts";
import { removeClaimFiles } from "@/lib/account-delete";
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
