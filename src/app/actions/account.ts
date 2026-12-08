"use server";

import { revalidatePath } from "next/cache";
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
