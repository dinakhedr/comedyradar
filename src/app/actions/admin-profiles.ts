"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { adminEditPath, adminListPath } from "@/lib/admin-paths";
import { requireSuperAdmin } from "@/lib/data/admin";
import { text, UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

/** Admin Profiles (spec 11.5 item 3). Each action runs a database function that checks the super admin again. */

const KINDS = ["comedian", "group"];

/** Back to the same list and profile, with a message. */
function back(form: FormData, msg: string) {
  const ret = text(form.get("ret"));
  const kind = text(form.get("kind"));
  const base = ret.startsWith("/admin/comedians") || ret.startsWith("/admin/groups") ? ret : adminListPath(kind);
  const u = new URL(base, "http://x");
  u.searchParams.set("msg", msg);
  redirect(`${u.pathname}?${u.searchParams}`);
}

async function run(fn: string, args: Record<string, unknown>): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(fn, error.message);
    return "error";
  }
  refresh();
  updateTag("profiles");
  return String(data);
}

/** House icon: put a comedian in the homepage "Comedians to track" section, or take them off. */
export async function setComedianHomepage(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const on = text(form.get("on"));
  if (!UUID.test(id) || (on !== "1" && on !== "0")) return back(form, "error");
  const r = await run("admin_set_comedian_homepage", { p_id: id, p_on: on === "1" });
  back(form, Number(r) > 0 ? (on === "1" ? "home_on" : "home_off") : "error");
}

export async function setProfileStatus(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const kind = text(form.get("kind"));
  const id = text(form.get("id"));
  if (!KINDS.includes(kind) || !UUID.test(id)) return;
  const r = await run("admin_set_profile", { p_kind: kind, p_id: id, p_status: text(form.get("status")), p_verified: form.get("verified") === "yes" });
  back(form, r === "ok" ? "saved" : "error");
}

export async function grantAccess(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const kind = text(form.get("kind"));
  const id = text(form.get("id"));
  if (!KINDS.includes(kind) || !UUID.test(id)) return;
  const r = await run("admin_grant_access", { p_kind: kind, p_id: id, p_email: text(form.get("email")).trim(), p_role: text(form.get("role")) });
  back(form, r === "ok" ? "added" : r === "no_account" ? "no_account" : "error");
}

export async function changeAccess(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("access_id"));
  if (!UUID.test(id)) return;
  const r = await run("admin_change_access", { p_access_id: id, p_role: text(form.get("role")) });
  back(form, r === "ok" ? "saved" : "error");
}

/** Deletes a comedian or group for good (Admin > Comedians or Groups > Edit). Needs the "I understand" tick. */
export async function deleteProfile(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const kind = text(form.get("kind"));
  const id = text(form.get("id"));
  if (!KINDS.includes(kind) || !UUID.test(id)) return;
  if (form.get("confirm") !== "yes") redirect(`${adminEditPath(kind, id)}?msg=confirm#delete`);
  const r = await run("admin_delete_profile", { p_kind: kind, p_id: id });
  updateTag("shows");
  updateTag("tours");
  if (r !== "ok") redirect(`${adminEditPath(kind, id)}?msg=error#delete`);
  redirect(`${adminListPath(kind)}?msg=deleted`);
}
