"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { isSignal } from "@/lib/admin-shows";
import { requireSuperAdmin } from "@/lib/data/admin";
import { photoError, text, UUID } from "@/lib/profile-server";
import { uploadPoster } from "@/lib/show-server";
import { createClient } from "@/lib/supabase/server";

/** Admin Shows and tours (spec 11.5 item 4). Each action runs a database function that checks the super admin again. */

const SHOW_STATUSES = ["draft", "pending", "published", "sold_out", "cancelled", "archived"];
const CONTENT_KINDS = ["tour", "podcast", "venue"];

/** Back to the same list, with a message. */
function back(form: FormData, msg: string) {
  const ret = text(form.get("ret"));
  // Venue statuses can also be changed from the old Settings venue list (links kept working).
  const settings = ret.startsWith("/admin/settings");
  const base = ret.startsWith("/admin/shows") || settings ? ret : "/admin/shows";
  const u = new URL(base, "http://x");
  u.searchParams.set("msg", settings && msg === "saved" ? "venue_status" : msg);
  redirect(`${u.pathname}?${u.searchParams}${settings ? "#locations" : ""}`);
}

async function run(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(fn, error.message);
    return null;
  }
  refresh();
  updateTag("shows");
  updateTag("tours");
  updateTag("profiles");
  return String(data);
}

const ids = (form: FormData) => form.getAll("ids").map(text).filter((v) => UUID.test(v)).slice(0, 300);

/** One show (inline selector) or several (bulk). */
export async function setShowSignal(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const list = ids(form);
  const signal = text(form.get("signal"));
  if (list.length === 0) return back(form, "none_picked");
  if (!isSignal(signal)) return back(form, "error");
  const r = await run("admin_set_show_signal", { p_ids: list, p_signal: signal });
  back(form, r && Number(r) > 0 ? "saved" : "error");
}

/**
 * House icons in Admin > Shows and tours. They save straight away with no page
 * reload (Dina, 2026-12-12), so they return true when saved instead of redirecting.
 */
async function quiet(fn: string, args: Record<string, unknown>): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(fn, error.message);
    return false;
  }
  updateTag("shows");
  updateTag("tours");
  return Number(data) > 0;
}

/** A show (single or tour date) in the homepage "Coming up" section, or not. */
export async function setShowHomepage(id: string, on: boolean): Promise<boolean> {
  await requireSuperAdmin();
  if (!UUID.test(id) || typeof on !== "boolean") return false;
  return quiet("admin_set_show_homepage", { p_id: id, p_on: on });
}

/** A show (single or tour date) in Featured on What's on, or not (sparkle icon, Dina 2026-12-20). */
export async function setShowWhatsOn(id: string, on: boolean): Promise<boolean> {
  await requireSuperAdmin();
  if (!UUID.test(id) || typeof on !== "boolean") return false;
  return quiet("admin_set_show_whats_on", { p_id: id, p_on: on });
}

/** A tour in the homepage "On tour" section, or not. Tours with no upcoming dates drop off by themselves. */
export async function setTourHomepage(id: string, on: boolean): Promise<boolean> {
  await requireSuperAdmin();
  if (!UUID.test(id) || typeof on !== "boolean") return false;
  return quiet("admin_set_tour_homepage", { p_id: id, p_on: on });
}

export async function declineSignalRequest(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const r = await run("admin_decline_signal_request", { p_id: id });
  back(form, r === "ok" ? "declined" : "error");
}

export async function setShowStatus(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const list = ids(form);
  const status = text(form.get("status"));
  if (list.length === 0) return back(form, "none_picked");
  if (!SHOW_STATUSES.includes(status)) return back(form, "error");
  const r = await run("admin_set_show_status", { p_ids: list, p_status: status });
  back(form, r && Number(r) > 0 ? "saved" : "error");
}

export async function setTicketLink(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const r = await run("admin_set_ticket_link", { p_id: id, p_url: text(form.get("ticket_url")).trim() });
  back(form, r === "ok" ? "saved" : r === "bad_url" ? "bad_url" : "error");
}

export async function setContentStatus(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const kind = text(form.get("kind"));
  const id = text(form.get("id"));
  if (!CONTENT_KINDS.includes(kind) || !UUID.test(id)) return;
  const r = await run("admin_set_content_status", { p_kind: kind, p_id: id, p_status: text(form.get("status")) });
  back(form, r === "ok" ? "saved" : "error");
}

/** Ticked tour dates drop their own poster and show the tour poster again. */
export async function applyTourPoster(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const list = ids(form);
  if (list.length === 0) return back(form, "none_picked");
  const r = await run("admin_use_tour_poster", { p_ids: list });
  back(form, r === null ? "error" : "tour_poster");
}

/**
 * Tours tab > pencil: the tour name and its wide and tall posters, once for
 * the whole tour. Its dates show the tour posters unless they have their own.
 */
export async function quickEditTour(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return back(form, "error");
  const name = text(form.get("name")).trim();
  if (!name || name.length > 120) return back(form, "tour_bad_name");
  const { file, error } = photoError(form, "poster");
  const { file: tallFile, error: tallError } = photoError(form, "poster_tall");
  if (error || tallError) return back(form, "tour_bad_poster");

  let posterUrl: string | null = null;
  let tallUrl: string | null = null;
  if (file || tallFile) {
    const supabase = await createClient();
    const { data } = await supabase.from("tours").select("comedian_id, group_id").eq("id", id).maybeSingle();
    const t = data as { comedian_id: string | null; group_id: string | null } | null;
    if (!t) return back(form, "error");
    const performer = t.group_id ? { kind: "group" as const, id: t.group_id } : { kind: "comedian" as const, id: t.comedian_id! };
    if (file) {
      posterUrl = await uploadPoster(supabase, performer, `tour-${id}`, file);
      if (!posterUrl) return back(form, "tour_poster_failed");
    }
    if (tallFile) {
      tallUrl = await uploadPoster(supabase, performer, `tour-${id}-tall`, tallFile);
      if (!tallUrl) return back(form, "tour_poster_failed");
    }
  }
  const r = await run("admin_update_tour", { p_id: id, p_name: name, p_poster_url: posterUrl, p_poster_tall_url: tallUrl });
  if (r !== "ok") return back(form, r === "bad_name" ? "tour_bad_name" : "error");

  // Optional: every date of the tour gets the new tour name as its show title
  // (this overwrites titles that were changed by hand). Page links stay the same.
  if (form.get("rename_shows") === "on") {
    const supabase = await createClient();
    const { error } = await supabase
      .from("shows")
      .update({ title: name.replace(/\s+/g, " ") })
      .eq("tour_id", id);
    if (error) {
      console.error("rename tour shows", error.message);
      return back(form, "tour_rename_failed");
    }
    refresh();
    updateTag("shows");
    return back(form, "tour_renamed");
  }
  back(form, "tour_saved");
}
