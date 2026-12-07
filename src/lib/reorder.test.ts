import { describe, expect, it } from "vitest";
import { moveItem, nearestSlot, sameOrder } from "./reorder";

describe("drag to reorder", () => {
  it("moves a card earlier or later", () => {
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
  });
  it("keeps the list when the move goes nowhere or out of range", () => {
    const l = ["a", "b"];
    expect(moveItem(l, 1, 1)).toEqual(["a", "b"]);
    expect(moveItem(l, 5, 0)).toEqual(["a", "b"]);
    expect(moveItem(l, 0, 9)).toEqual(["b", "a"]);
    expect(l).toEqual(["a", "b"]);
  });
  it("finds the slot under the pointer", () => {
    const row = [0, 1, 2].map((i) => ({ left: i * 100, top: 0, width: 90, height: 120 }));
    expect(nearestSlot(row, 150, 60)).toBe(1);
    expect(nearestSlot(row, -40, 300)).toBe(0);
    expect(nearestSlot(row, 999, 60)).toBe(2);
    expect(nearestSlot([], 0, 0)).toBe(-1);
  });
  it("compares orders", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false);
  });
});
