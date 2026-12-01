import { describe, expect, it } from "vitest";
import {
  cairoInputToIso,
  intIn,
  isCurrency,
  placementPerformer,
  isoToCairoInput,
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
