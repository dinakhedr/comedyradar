/** Small helpers for drag-to-reorder lists (Admin > Spotlight "Live now"). */

/** A copy of the list with the item at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = list.slice();
  if (from < 0 || from >= out.length) return out;
  const dest = Math.max(0, Math.min(out.length - 1, to));
  const [item] = out.splice(from, 1);
  out.splice(dest, 0, item);
  return out;
}

export type Box = { left: number; top: number; width: number; height: number };

/** The slot whose centre is closest to the pointer (-1 for an empty list). */
export function nearestSlot(boxes: readonly Box[], x: number, y: number): number {
  let best = -1;
  let bestD = Infinity;
  boxes.forEach((b, i) => {
    const dx = b.left + b.width / 2 - x;
    const dy = b.top + b.height / 2 - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** True when two id lists are in the same order. */
export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
