/** Admin Spotlight (spec 11.5 item 6): dates typed in Cairo time, and placement states. */

const TZ = "Africa/Cairo";

/** Most slides the homepage Spotlight can show (Settings > Homepage). Placements themselves are unlimited. */
export const MAX_SPOTLIGHT_SLIDES = 10;

/** Minutes Cairo is ahead of UTC at one instant (2 or 3 hours, with summer time). */
function cairoOffsetMinutes(at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(at));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (
    (Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) -
      Math.floor(at / 60000) * 60000) /
    60000
  );
}

/** "2026-12-05T20:30" typed as Cairo time → ISO string, or null when empty or not a date. */
export function cairoInputToIso(v: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(asUtc)) return null;
  let t = asUtc - cairoOffsetMinutes(asUtc) * 60000;
  t = asUtc - cairoOffsetMinutes(t) * 60000;
  return new Date(t).toISOString();
}

/** ISO → "2026-12-05T20:30" in Cairo time, for a datetime-local field. */
export function isoToCairoInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const local = new Date(t + cairoOffsetMinutes(t) * 60000);
  return local.toISOString().slice(0, 16);
}

export const CURRENCIES = ["EGP", "USD", "AED", "SAR", "EUR", "GBP"] as const;
export const isCurrency = (v: string) =>
  (CURRENCIES as readonly string[]).includes(v);

/** A whole number within limits, or the fallback. */
export function intIn(
  v: string,
  min: number,
  max: number,
  fallback: number | null,
): number | null {
  if (!/^-?\d+$/.test(v.trim())) return fallback;
  const n = Number(v);
  return n >= min && n <= max ? n : fallback;
}

/** One row of show_performers with its comedian or group name. */
export type PlacementAct = {
  billing_order: number | null;
  link_status: string | null;
  comedians: { name: string } | null;
  comedy_groups: { name: string } | null;
};

/** The show's main act for the admin Spotlight cards and table. */
export type PlacementPerformer = {
  kind: "comedian" | "group";
  name: string;
  /** Other comedians on the bill, not counted in name. */
  more: number;
};

/**
 * The main act of a show: the group / comedy club when there is one, else the
 * first-billed comedian (same rule as Social images). `more` counts the other
 * comedians when there is no group. Declined links do not count.
 */
export function placementPerformer(
  acts: PlacementAct[] | null | undefined,
): PlacementPerformer | null {
  const list = (acts ?? [])
    .filter((a) => a.link_status !== "declined")
    .map((a, i) => ({ a, i }))
    .sort(
      (x, y) =>
        (x.a.billing_order ?? 1) - (y.a.billing_order ?? 1) || x.i - y.i,
    )
    .map(({ a }) => a);
  const group = list.find((a) => a.comedy_groups?.name);
  if (group) return { kind: "group", name: group.comedy_groups!.name, more: 0 };
  const comedians = list.filter((a) => a.comedians?.name);
  if (comedians.length === 0) return null;
  return {
    kind: "comedian",
    name: comedians[0].comedians!.name,
    more: comedians.length - 1,
  };
}

type OrderRow = {
  id: string;
  state: "live" | "scheduled" | "ended";
  is_hidden: boolean;
  starts_at: string;
};

/**
 * "All placements" table order. Rows on the homepage carousel (the Live now
 * cards, in their dragged order) get 1, 2, 3... and come first. Then
 * scheduled (soonest first), hidden live ones, and ended (newest first),
 * all with no number.
 */
export function orderPlacements<T extends OrderRow>(
  rows: T[],
  liveIds: string[],
): (T & { order: number | null })[] {
  const pos = new Map(liveIds.map((id, i) => [id, i + 1]));
  const group = (r: T) =>
    pos.has(r.id) ? 0 : r.state === "scheduled" ? 1 : r.state === "live" ? 2 : 3;
  return rows
    .map((r) => ({ ...r, order: pos.get(r.id) ?? null }))
    .sort((a, b) => {
      const g = group(a) - group(b);
      if (g) return g;
      if (a.order != null && b.order != null) return a.order - b.order;
      const t = Date.parse(a.starts_at) - Date.parse(b.starts_at);
      return group(a) === 1 ? t : -t;
    });
}

/**
 * Priority for a new placement, so it lands at the end of Live now. Dragging
 * gives the live cards 10, 20, 30... (highest first), so go one step below.
 */
export function endPriority(livePriorities: number[]): number {
  if (livePriorities.length === 0) return 10;
  return Math.max(0, Math.min(...livePriorities) - 10);
}
