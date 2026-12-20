"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { cairoInputToIso, endPriority, intIn, isCurrency, MAX_SPOTLIGHT_SLIDES } from "@/lib/admin-spotlight";
import { getAdminSpotlight, requireSuperAdmin } from "@/lib/data/admin";
import { text, UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

/** Admin Spotlight (spec 11.5 item 6). Each action runs a database function that checks the super admin again. */

function back(msg: string, extra: Record<string, string> = {}) {
  const u = new URLSearchParams({ ...extra, msg });
  redirect(`/admin/spotlight?${u}`);
}

async function run(fn: string, args: Record<string, unknown>): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(fn, error.message);
    return "error";
  }
  refresh();
  updateTag("spotlight");
  updateTag("site-settings");
  return String(data);
}

export async function savePlacement(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const show = text(form.get("show_id"));
  if (!UUID.test(show)) return back("no_show");
  const paid = form.get("is_paid") === "yes";
  const amount = Number(text(form.get("amount")).replace(",", "."));
  const currency = text(form.get("currency"));
  const r = await run("admin_save_placement", {
    p_id: UUID.test(id) ? id : null,
    p_show_id: show,
    p_starts_at: cairoInputToIso(text(form.get("starts_at"))),
    p_ends_at: cairoInputToIso(text(form.get("ends_at"))),
    p_priority: intIn(text(form.get("priority")), 0, 1000, 0),
    p_preferred_slide: intIn(text(form.get("preferred_slide")), 1, MAX_SPOTLIGHT_SLIDES, null),
    p_is_paid: paid,
    p_amount: paid && Number.isFinite(amount) && amount >= 0 ? amount : null,
    p_currency: isCurrency(currency) ? currency : "EGP",
    p_client: text(form.get("client")).slice(0, 120),
    p_notes: text(form.get("notes")).slice(0, 500),
  });
  if (r === "bad_dates") {
    // Reopen the pop-up so the dates can be fixed.
    return back("bad_dates", UUID.test(id) ? { edit: id } : { show });
  }
  back(r === "ok" ? "saved" : r === "not_found" ? "no_show" : "error");
}

/**
 * Star in Admin > Shows and tours, after "Add to the Spotlight?" is confirmed (Dina, 20 Dec 2026):
 * adds the show straight away, free, from now until the show starts, last in the Live now order,
 * then opens the Spotlight list. Dates and payment can be changed later with the pencil.
 */
export async function quickAddPlacement(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const show = text(form.get("show_id"));
  if (!UUID.test(show)) return back("no_show");
  const data = await getAdminSpotlight();
  const r = await run("admin_save_placement", {
    p_id: null,
    p_show_id: show,
    p_starts_at: null,
    p_ends_at: null,
    p_priority: endPriority(data.live.map((p) => p.priority)),
    p_preferred_slide: null,
    p_is_paid: false,
    p_amount: null,
    p_currency: "EGP",
    p_client: "",
    p_notes: "",
  });
  back(r === "ok" ? "added" : r === "bad_dates" || r === "not_found" ? "no_show" : "error");
}

/** Trash icon: deletes a placement for good, after the "Delete? Yes / Cancel" step. */
export async function deletePlacement(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const r = await run("admin_delete_placement", { p_id: id });
  // Stay on the tab the placement was deleted from (Active or Expired).
  back(r === "deleted" ? "deleted" : "error", form.get("tab") === "expired" ? { tab: "expired" } : {});
}

/** Hides a placement from the homepage (it stays in the list), or shows it again. */
export async function setPlacementHidden(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) return;
  const hide = form.get("hidden") === "yes";
  const r = await run("admin_set_placement_hidden", { p_id: id, p_hidden: hide });
  back(r === "ok" ? (hide ? "hidden" : "shown") : "error");
}

/**
 * Drag to reorder (Live now cards). Saves the whole order at once and answers
 * instead of redirecting, so the cards stay where they were dropped.
 * "stale" = the live list changed meanwhile (e.g. a placement ended): reload.
 */
export async function reorderPlacements(ids: string[]): Promise<"ok" | "stale" | "error"> {
  await requireSuperAdmin();
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || !ids.every((id) => typeof id === "string" && UUID.test(id))) {
    return "error";
  }
  const r = await run("admin_reorder_placements", { p_ids: ids });
  return r === "ok" || r === "stale" ? r : "error";
}
