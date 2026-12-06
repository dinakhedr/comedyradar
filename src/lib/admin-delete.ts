/** Helpers for the super admin delete pages (shows, tours, venues). */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** At most this many shows are deleted in one go. */
export const MAX_DELETE = 300;

/** Ids from "a,b,c" (address) or a list (form), valid and unique, lower case. */
export function deleteIds(v: string | string[] | undefined | null): string[] {
  const parts = (Array.isArray(v) ? v : [v ?? ""]).flatMap((x) => x.split(","));
  const out: string[] = [];
  for (const p of parts) {
    const id = p.trim().toLowerCase();
    if (UUID.test(id) && !out.includes(id)) out.push(id);
  }
  return out.slice(0, MAX_DELETE);
}

/** Where to go back to after a show delete: only the admin Shows and tours list. */
export function showsReturn(ret: string | null | undefined): string {
  const r = (ret ?? "").trim();
  if (!r.startsWith("/admin/shows") || r.startsWith("//") || r.startsWith("/admin/shows/")) return "/admin/shows";
  return r;
}

/** Adds ?msg= to a same-site path, keeping its other address words. */
export function withMsg(path: string, msg: string, hash = ""): string {
  const u = new URL(path, "http://x");
  u.searchParams.delete("s");
  u.searchParams.set("msg", msg);
  return `${u.pathname}?${u.searchParams}${hash}`;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
