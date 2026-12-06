"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { deleteIds, showsReturn, withMsg } from "@/lib/admin-delete";
import { requireSuperAdmin } from "@/lib/data/admin";
import { text, UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

/**
 * Super admin deletes (Dina, 2026-12-06): shows (row trash icon or many ticked),
 * tours (with or without their dates) and venues (only once no show uses them).
 * Each needs the "I understand" tick. The database only lets the super admin delete.
 */

function done() {
  refresh();
  updateTag("shows");
  updateTag("tours");
  updateTag("profiles");
  updateTag("cities");
}

/** Bulk bar "Delete": open the confirm page with the ticked shows. */
export async function askDeleteShows(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const ret = showsReturn(text(form.get("ret")));
  const list = deleteIds(form.getAll("ids").map(text));
  if (list.length === 0) redirect(withMsg(ret, "none_picked"));
  redirect(`/admin/shows/delete?ids=${list.join(",")}&ret=${encodeURIComponent(ret)}`);
}

/** Confirm page "Delete": the shows go for good, with their lineup, Spotlight spots and ticket clicks. */
export async function deleteShows(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const ret = showsReturn(text(form.get("ret")));
  const list = deleteIds(form.getAll("ids").map(text));
  const again = `/admin/shows/delete?ids=${list.join(",")}&ret=${encodeURIComponent(ret)}`;
  if (list.length === 0) redirect(withMsg(ret, "none_picked"));
  if (form.get("confirm") !== "yes") redirect(`${again}&msg=confirm`);
  const supabase = await createClient();
  const { data, error } = await supabase.from("shows").delete().in("id", list).select("id");
  if (error || !data?.length) {
    if (error) console.error("delete shows", error.message);
    redirect(`${again}&msg=error`);
  }
  done();
  redirect(withMsg(ret, data.length === 1 ? "show_deleted" : "shows_deleted"));
}

/** Edit tour > Delete: the tour goes; its dates go too, or stay as single shows. */
export async function deleteTour(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) redirect("/admin/shows?tab=tours&msg=error");
  const page = `/admin/shows/tours/${id}/edit`;
  if (form.get("confirm") !== "yes") redirect(`${page}?msg=confirm#delete`);
  const withDates = form.get("with_dates") === "yes";
  const supabase = await createClient();
  const dates = withDates
    ? await supabase.from("shows").delete().eq("tour_id", id)
    : await supabase.from("shows").update({ tour_id: null }).eq("tour_id", id);
  if (dates.error) {
    console.error("delete tour dates", dates.error.message);
    redirect(`${page}?msg=error#delete`);
  }
  const { data, error } = await supabase.from("tours").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("delete tour", error.message);
    done();
    redirect(`${page}?msg=error#delete`);
  }
  done();
  redirect(`/admin/shows?tab=tours&msg=${withDates ? "tour_deleted_dates" : "tour_deleted"}`);
}

const venuePage = (id: string, msg: string) => `/admin/venues/${id}/delete?msg=${msg}`;

/** Venue delete page: move every show at this venue to another venue in the same city. */
export async function moveVenueShows(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  const to = text(form.get("to"));
  if (!UUID.test(id)) redirect("/admin/venues");
  if (!UUID.test(to) || to === id) redirect(venuePage(id, "pick_venue"));
  const supabase = await createClient();
  const { data: pair } = await supabase.from("venues").select("id, city_id").in("id", [id, to]);
  const from = pair?.find((v) => v.id === id);
  const target = pair?.find((v) => v.id === to);
  if (!from || !target || from.city_id !== target.city_id) redirect(venuePage(id, "pick_venue"));
  const { error } = await supabase.from("shows").update({ venue_id: to }).eq("venue_id", id);
  if (error) {
    console.error("move venue shows", error.message);
    redirect(venuePage(id, "error"));
  }
  done();
  redirect(venuePage(id, "moved"));
}

/** Venue delete page: archive instead (the venue is hidden, its shows keep it). */
export async function archiveVenue(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) redirect("/admin/venues");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_content_status", { p_kind: "venue", p_id: id, p_status: "archived" });
  if (error || data !== "ok") {
    if (error) console.error("archive venue", error.message);
    redirect(venuePage(id, "error"));
  }
  done();
  redirect(venuePage(id, "archived"));
}

/** Venue delete page: delete for good, only when no show uses it. */
export async function deleteVenue(form: FormData): Promise<void> {
  await requireSuperAdmin();
  const id = text(form.get("id"));
  if (!UUID.test(id)) redirect("/admin/venues");
  if (form.get("confirm") !== "yes") redirect(venuePage(id, "confirm"));
  const supabase = await createClient();
  const { count } = await supabase.from("shows").select("id", { count: "exact", head: true }).eq("venue_id", id);
  if ((count ?? 0) > 0) redirect(venuePage(id, "has_shows"));
  const { data, error } = await supabase.from("venues").delete().eq("id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("delete venue", error.message);
    redirect(venuePage(id, "error"));
  }
  done();
  redirect("/admin/venues?msg=venue_deleted");
}
