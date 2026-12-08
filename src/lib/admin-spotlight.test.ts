import { describe, expect, it } from "vitest";
import {
  cairoInputToIso,
  intIn,
  isCurrency,
  placementPerformer,
  isoToCairoInput,
  orderPlacements,
  endPriority,
} from "./admin-spotlight";

describe("admin spotlight", () => {
  it("reads datetime fields as Cairo time", () => {
    // December: Cairo is UTC+2.
    expect(cairoInputToIso("2026-12-05T20:30")).toBe(
      "2026-12-05T18:30:00.000Z",
    );
    // July: summer time, UTC+3.
    expect(cairoInputToIso("2026-07-10T21:00")).toBe(
      "2026-07-10T18:00:00.000Z",
    );
    expect(cairoInputToIso("")).toBeNull();
    expect(cairoInputToIso("tomorrow")).toBeNull();
  });
  it("fills datetime fields in Cairo time", () => {
    expect(isoToCairoInput("2026-12-05T18:30:00.000Z")).toBe(
      "2026-12-05T20:30",
    );
    expect(isoToCairoInput(null)).toBe("");
  });
  it("checks numbers and currencies", () => {
    expect(intIn("3", 1, 5, null)).toBe(3);
    expect(intIn("9", 1, 5, null)).toBeNull();
    expect(intIn("abc", 0, 100, 0)).toBe(0);
    expect(isCurrency("EGP")).toBe(true);
    expect(isCurrency("BTC")).toBe(false);
  });
});

describe("placementPerformer", () => {
  const c = (name: string, billing_order = 1, link_status = "accepted") => ({
    billing_order, link_status, comedians: { name }, comedy_groups: null,
  });
  const g = (name: string, billing_order = 1) => ({
    billing_order, link_status: "accepted", comedians: null, comedy_groups: { name },
  });
  it("one comedian", () => {
    expect(placementPerformer([c("Boosh Bshasha")])).toEqual({ kind: "comedian", name: "Boosh Bshasha", more: 0 });
  });
  it("a club or group wins over its lineup", () => {
    expect(placementPerformer([c("A"), g("Cairo Comedy Club", 2), c("B", 3)])).toEqual({ kind: "group", name: "Cairo Comedy Club", more: 0 });
  });
  it("several comedians: first billed + how many more", () => {
    expect(placementPerformer([c("B", 2), c("A", 1), c("C", 3)])).toEqual({ kind: "comedian", name: "A", more: 2 });
  });
  it("declined links and empty lists", () => {
    expect(placementPerformer([c("A", 1, "declined"), c("B", 2)])).toEqual({ kind: "comedian", name: "B", more: 0 });
    expect(placementPerformer([])).toBeNull();
    expect(placementPerformer(null)).toBeNull();
  });
});

describe("spotlight table order", () => {
  const row = (id: string, state: "live" | "scheduled" | "ended", starts_at: string, is_hidden = false) => ({ id, state, starts_at, is_hidden });
  it("numbers the Live now cards 1, 2, 3 and lists them first", () => {
    const rows = [
      row("ended-old", "ended", "2026-11-01T00:00:00Z"),
      row("b", "live", "2026-12-01T00:00:00Z"),
      row("sched-late", "scheduled", "2026-12-20T00:00:00Z"),
      row("hidden", "live", "2026-12-02T00:00:00Z", true),
      row("ended-new", "ended", "2026-11-20T00:00:00Z"),
      row("a", "live", "2026-12-05T00:00:00Z"),
      row("sched-soon", "scheduled", "2026-12-10T00:00:00Z"),
    ];
    const out = orderPlacements(rows, ["a", "b"]);
    expect(out.map((r) => r.id)).toEqual(["a", "b", "sched-soon", "sched-late", "hidden", "ended-new", "ended-old"]);
    expect(out.map((r) => r.order)).toEqual([1, 2, null, null, null, null, null]);
  });
  it("puts a new placement at the end of Live now", () => {
    expect(endPriority([])).toBe(10);
    expect(endPriority([30, 20, 10])).toBe(0);
    expect(endPriority([70, 50, 40])).toBe(30);
  });
});
