"use server";

import { redirect } from "next/navigation";
import { adminSupabase, clearActAs, readActAs, readSavedAdminSession, saveActAs } from "@/lib/act-as";
import { getAdminAccount, requireSuperAdmin } from "@/lib/data/admin";
import { UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/**
 * Super admin only: open an account's dashboard as that account, without their password
 * (Dina, 18 Dec 2026, "Full act as"). Never another super admin, never yourself.
 */
export async function startActingAs(form: FormData): Promise<void> {
  const me = await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id) || id === me.id) redirect("/admin/accounts?msg=act_as_error");
  const target = await getAdminAccount(id);
  if (!target || target.super_admin || !target.email) redirect("/admin/accounts?msg=act_as_error");
  const admin = adminSupabase();
  if (!admin) redirect("/admin/accounts?msg=act_as_setup");

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) redirect("/admin/accounts?msg=act_as_error");

  // A one-time sign-in token for the account. Nothing is emailed.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: target.email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("act as: generateLink", linkError?.message);
    redirect("/admin/accounts?msg=act_as_error");
  }

  await saveActAs({ id: me.id, a: session.access_token, r: session.refresh_token }, { id: target.id, name: target.name ?? target.email });
  const { error: verifyError } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  if (verifyError) {
    console.error("act as: verifyOtp", verifyError.message);
    await clearActAs();
    redirect("/admin/accounts?msg=act_as_error");
  }
  const { error: logError } = await admin.from("activity_log").insert({
    account_id: me.id,
    action: "act_as_start",
    entity_type: "account",
    entity_id: target.id,
    details: { name: target.name ?? target.email },
  });
  if (logError) console.error("act as: log", logError.message);
  redirect("/dashboard");
}

/** Back to admin: end the account's session in this browser and put the super admin's back. */
export async function stopActingAs(): Promise<void> {
  const [saved, act] = await Promise.all([readSavedAdminSession(), readActAs()]);
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  await clearActAs();
  if (!saved) redirect("/signin");
  const { data, error } = await supabase.auth.setSession({ access_token: saved.a, refresh_token: saved.r });
  if (error || data.user?.id !== saved.id) {
    if (!error) await supabase.auth.signOut({ scope: "local" });
    redirect("/signin?next=/admin/accounts");
  }
  const admin = adminSupabase();
  if (admin && act) {
    const { error: logError } = await admin.from("activity_log").insert({
      account_id: saved.id,
      action: "act_as_end",
      entity_type: "account",
      entity_id: act.id,
      details: { name: act.name },
    });
    if (logError) console.error("act as: log", logError.message);
  }
  redirect(act ? `/admin/accounts/${act.id}` : "/admin/accounts");
}
