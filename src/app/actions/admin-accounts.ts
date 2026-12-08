"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cleanPhone, emailMatches, isAccountAction, isAccountKind } from "@/lib/admin-accounts";
import { removeClaimFiles } from "@/lib/account-delete";
import { checkDisplayName } from "@/lib/account-forms";
import { getAdminAccount, requireSuperAdmin } from "@/lib/data/admin";
import { text, UUID } from "@/lib/profile-server";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { promoteMember } from "@/lib/promote-member";
import { createClient } from "@/lib/supabase/server";

/** Admin Accounts (spec 11.5 item 5). Passwords are never seen: a reset sends the person a link from Supabase Auth. */

function back(form: FormData, msg: string) {
  const ret = text(form.get("ret"));
  const base = ret.startsWith("/admin/accounts") ? ret : "/admin/accounts";
  const u = new URL(base, "http://x");
  u.searchParams.set("msg", msg);
  redirect(`${u.pathname}?${u.searchParams}`);
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Sign out of all devices, suspend, or lift a suspension. */
export async function accountAction(form: FormData): Promise<void> {
  const me = await requireSuperAdmin();
  const id = text(form.get("id"));
  const action = text(form.get("action"));
  if (!UUID.test(id) || !isAccountAction(action)) return;
  if (id === me.id) return back(form, "protected");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_account_action", {
    p_id: id,
    p_action: action,
  });
  if (error) console.error("admin_account_action", error.message);
  refresh();
  back(
    form,
    error
      ? "error"
      : data === "ok"
        ? action
        : data === "protected"
          ? "protected"
          : "error",
  );
}

/** Emails the person a link to choose a new password. */
export async function sendPasswordReset(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const account = await getAdminAccount(id);
  if (!account?.email) return back(form, "error");
  // A separate client with no saved session: the link must work in the person's
  // own browser, so it uses the one-time sign-in in the link (not the admin's cookies).
  const auth = createSupabase(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  ).auth;
  const { error } = await auth.resetPasswordForEmail(account.email, {
    redirectTo: `${await origin()}/auth/recovery`,
  });
  if (error) console.error("admin reset link", error.code);
  back(
    form,
    error
      ? error.code?.includes("rate_limit")
        ? "rate_limit"
        : "error"
      : "reset_sent",
  );
}

/** Changes the account type (Member / Comedian / Manager or agent). It gives no rights by itself. */
export async function setAccountType(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const type = text(form.get("type"));
  if (!UUID.test(id) || !isAccountKind(type)) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_account_type", {
    p_id: id,
    p_type: type,
  });
  if (error) console.error("admin_set_account_type", error.message);
  refresh();
  back(form, !error && data === "ok" ? "type_saved" : "error");
}

/** Saves the name or the phone on someone's account (account page, one field per form). */
export async function saveAccountField(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const field = text(form.get("field"));
  if (!UUID.test(id) || (field !== "name" && field !== "phone")) return;
  let value: string | null;
  if (field === "name") {
    const name = text(form.get("value")).trim().replace(/\s+/g, " ");
    if (checkDisplayName(name)) return back(form, "bad_name");
    value = name;
  } else {
    const phone = cleanPhone(text(form.get("value")));
    if (phone === null) return back(form, "bad_phone");
    value = phone || null;
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("accounts")
    .update(field === "name" ? { display_name: value } : { phone: value })
    .eq("id", id);
  if (error) console.error("saveAccountField", error.message);
  refresh();
  back(form, error ? "error" : `${field}_saved`);
}

/** Changes someone's role on one page, or removes their access (account page). */
export async function changeAccountAccess(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const access = text(form.get("access"));
  const role = text(form.get("role"));
  if (!UUID.test(access) || !["admin", "moderator", "remove"].includes(role)) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_change_access", { p_access_id: access, p_role: role });
  if (error) console.error("admin_change_access", error.message);
  refresh();
  back(form, !error && data === "ok" ? (role === "remove" ? "access_removed" : "access_saved") : "error");
}

/** Gives the account access to a comedian or group page (value "comedian:<id>" or "group:<id>"). */
export async function grantAccountAccess(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const [kind, profileId] = text(form.get("page")).split(":");
  const role = text(form.get("role"));
  if (!UUID.test(id)) return;
  if ((kind !== "comedian" && kind !== "group") || !UUID.test(profileId ?? "") || (role !== "admin" && role !== "moderator")) {
    return back(form, "pick_page");
  }
  const account = await getAdminAccount(id);
  if (!account?.email) return back(form, "error");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_grant_access", {
    p_kind: kind,
    p_id: profileId,
    p_email: account.email,
    p_role: role,
  });
  if (error) console.error("admin_grant_access", error.message);
  if (!error && data === "ok") await promoteMember(id);
  refresh();
  back(form, !error && data === "ok" ? "access_added" : "error");
}

/**
 * Deletes someone's account for good (confirm page: tick + their email typed).
 * Claim documents go first (Storage API), then the database erases the person.
 */
export async function deleteAccount(form: FormData): Promise<void> {
  const me = await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const confirmPage = `/admin/accounts/${id}/delete`;
  const again = (msg: string) => redirect(`${confirmPage}?msg=${msg}`);
  if (form.get("confirm") !== "yes") return again("confirm");
  const account = await getAdminAccount(id);
  if (!account) redirect("/admin/accounts?msg=deleted");
  if (account.super_admin || id === me.id) return again("protected");
  if (!emailMatches(text(form.get("email")), account.email)) return again("mismatch");

  await removeClaimFiles(id);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_account", {
    p_id: id,
    p_email: account.email ?? "",
  });
  if (error) console.error("admin_delete_account", error.message);
  if (error || data !== "ok") return again(data === "protected" ? "protected" : "error");
  refresh();
  redirect("/admin/accounts?msg=deleted");
}
