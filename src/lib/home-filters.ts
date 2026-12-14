import { WHEN_FILTERS, whenRange, type WhenFilter } from "./dates";

/**
 * The homepage "when" choice. With no chip picked ("all"), Coming up lists the
 * next shows whatever their date. The chips narrow it to Tonight, This weekend
 * or This month. "past" (the Past shows pill, Dina 2026-12-09) lists the last
 * shows instead, newest first.
 */
export type HomeWhen = WhenFilter | "all" | "past";

export function parseHomeWhen(value: string | string[] | undefined): HomeWhen {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === "past") return "past";
  return WHEN_FILTERS.includes(v as WhenFilter) ? (v as WhenFilter) : "all";
}

/** The time window for an upcoming homepage choice, in UTC. "all" has no end. */
export function homeWindow(when: Exclude<HomeWhen, "past">, now: Date): { from: Date; to: Date | null } {
  return when === "all" ? { from: now, to: null } : whenRange(when, now);
}
