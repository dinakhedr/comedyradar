/**
 * On tour radar layout (Dina's pick A, 2026-12-18): one dot per country, its number of
 * upcoming shows inside, and the country name straight to the left or right of its dot
 * (above or below only when neither side fits), always the same small gap from the dot.
 * Dots that sit too close are eased apart and nothing overlaps. Pure geometry, run on the
 * server once per radar size (560, 440 and 320 px).
 */

export type RadarSize = {
  /** Radar width in px. */
  S: number;
  /** Label font size and letter spacing (em), as in radar-home.css. */
  font: number;
  ls: number;
  /** Country dot radius in px (a bigger dot for 10 shows or more). */
  r: number;
  rBig: number;
  /** Visible gap between a dot's edge and its name. */
  G: number;
  /** Smallest distance between two dot centres. */
  minGap: number;
  /** Egypt in the middle: its dot radius, and the top and height of its name. */
  homeR: number;
  homeLabTop: number;
};

export const RADAR_SIZES = {
  desktop: { S: 560, font: 12, ls: 0.08, r: 9, rBig: 11, G: 6, minGap: 32, homeR: 14, homeLabTop: 21 },
  mid: { S: 440, font: 12, ls: 0.08, r: 9, rBig: 11, G: 6, minGap: 30, homeR: 14, homeLabTop: 21 },
  phone: { S: 320, font: 9.5, ls: 0.05, r: 7, rBig: 8, G: 4.5, minGap: 21, homeR: 11, homeLabTop: 16 },
} satisfies Record<string, RadarSize>;

// Nunito ExtraBold (800) advance widths in em, for upper-case labels.
const EM: Record<string, number> = {
  A: 0.753, B: 0.695, C: 0.684, D: 0.774, E: 0.605, F: 0.57, G: 0.742, H: 0.78, I: 0.297, J: 0.372, K: 0.688, L: 0.573, M: 0.876,
  N: 0.753, O: 0.796, P: 0.664, Q: 0.796, R: 0.696, S: 0.641, T: 0.632, U: 0.743, V: 0.727, W: 1.12, X: 0.685, Y: 0.631, Z: 0.615,
  " ": 0.279, ".": 0.26, "-": 0.44, "'": 0.256, "&": 0.745,
};
const CAP = 0.705;

/** Width in px of the visible upper-case text (letter spacing after the last letter left out). */
export function labelWidth(text: string, font: number, ls: number): number {
  const t = text.toUpperCase();
  let em = 0;
  for (const ch of t) em += EM[ch] ?? 0.72;
  return em * font + Math.max(0, t.length - 1) * ls * font;
}

export type RadarCountry = { code: string; label: string; n: number; x: number; y: number };
export type PlacedCountry = {
  code: string;
  /** Dot centre, % of the radar. */
  dx: number;
  dy: number;
  /** Name: anchor x and vertical centre in %, and which side of the text sits at x. */
  lx: number;
  ly: number;
  anchor: "start" | "end" | "middle";
  /** Bearing of the dot from the middle, for the sweep timing. */
  bearing: number;
};

type Box = { x: number; y: number; w: number; h: number };
type Item = { code: string; text: string; x: number; y: number; r: number };

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const boxDist = (b: Box, px: number, py: number) =>
  Math.hypot(Math.max(b.x, Math.min(px, b.x + b.w)) - px, Math.max(b.y, Math.min(py, b.y + b.h)) - py);

/** Push dots apart to at least minGap, keep them between minR and maxR from the middle. */
function spread(items: Item[], minGap: number, c: number, minR: number, maxR: number, iters = 40) {
  for (let k = 0; k < iters; k++) {
    let moved = false;
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i]!;
        const b = items[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= minGap) continue;
        if (d < 0.01) {
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        const push = (minGap - d) / 2 + 0.2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    for (const p of items) {
      const r = Math.hypot(p.x - c, p.y - c) || 0.01;
      const want = Math.min(maxR, Math.max(minR, r));
      if (want !== r) {
        p.x = c + ((p.x - c) / r) * want;
        p.y = c + ((p.y - c) / r) * want;
      }
    }
    if (!moved) break;
  }
}

/**
 * Places every country for one radar size. Input positions are in px of a 560 px radar
 * (from radar-geo); they are pulled in toward the middle so no dot sits on the rim.
 */
export function layoutRadar(countries: RadarCountry[], z: RadarSize): PlacedCountry[] {
  const { S, font, G } = z;
  const c = S / 2;
  const k = (S / 560) * 0.84;
  const items: Item[] = countries.map((p) => ({
    code: p.code,
    text: p.label,
    x: c + (p.x - 280) * k,
    y: c + (p.y - 280) * k,
    r: p.n >= 10 ? z.rBig : z.r,
  }));
  const minR = z.homeR + z.minGap * 0.75;
  const maxR = S * 0.39;
  const h = font * CAP;
  const egW = labelWidth("Egypt", font, z.ls);
  const avoid: Box[] = [
    { x: c - z.homeR - 2, y: c - z.homeR - 2, w: 2 * z.homeR + 4, h: 2 * z.homeR + 4 },
    { x: c - egW / 2, y: c + z.homeLabTop, w: egW, h: font * 1.1 },
  ];
  // Straight right, below, left and above; the side spots score best.
  const angs = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  const at = (L: Item, t: number, w: number): Box => {
    const ux = Math.cos(t);
    const uy = Math.sin(t);
    let lo = 0;
    let hi = 400;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const b = { x: L.x + ux * m - w / 2, y: L.y + uy * m - h / 2, w, h };
      if (boxDist(b, L.x, L.y) >= L.r + G) hi = m;
      else lo = m;
    }
    return { x: L.x + ux * hi - w / 2, y: L.y + uy * hi - h / 2, w, h };
  };
  const crowd = (L: Item) => items.filter((o) => o !== L && Math.hypot(o.x - L.x, o.y - L.y) < 80).length;

  let boxes: (Box & { item: Item })[] = [];
  const iters = 60;
  for (let it = 0; it < iters; it++) {
    spread(items, z.minGap, c, minR, maxR);
    boxes = [];
    const conflicts: [Item, { x: number; y: number; fixed?: boolean; text?: string }][] = [];
    for (const L of [...items].sort((p, q) => crowd(q) - crowd(p))) {
      const w = labelWidth(L.text, font, z.ls);
      const out = Math.atan2(L.y - c, L.x - c);
      let best: Box | null = null;
      let bestS = Infinity;
      let bestHit: { x: number; y: number; fixed?: boolean; text?: string } | null = null;
      let bestT = 0;
      for (const t of angs) {
        const b = at(L, t, w);
        let diff = Math.abs(t - out) % (2 * Math.PI);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        let s = diff * 3 + Math.abs(Math.sin(t)) * 14;
        let hit: { x: number; y: number; fixed?: boolean; text?: string } | null = null;
        let hitA = 0;
        const pad = { x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 };
        for (const o of items) {
          if (o === L) continue;
          const a = overlap(pad, { x: o.x - o.r - 1, y: o.y - o.r - 1, w: 2 * o.r + 2, h: 2 * o.r + 2 });
          if (a) {
            s += a * 50;
            if (a > hitA) [hitA, hit] = [a, o];
          }
        }
        for (const o of boxes) {
          const a = overlap(pad, o);
          if (a) {
            s += a * 50;
            if (a > hitA) [hitA, hit] = [a, o.item];
          }
        }
        for (const o of avoid) {
          const a = overlap(pad, o);
          if (a) {
            s += a * 50;
            if (a > hitA) [hitA, hit] = [a, { x: o.x + o.w / 2, y: o.y + o.h / 2, fixed: true }];
          }
        }
        // The name must read as its own dot's: no other dot nearer to it.
        const own = boxDist(b, L.x, L.y) - L.r;
        for (const o of items)
          if (o !== L && boxDist(b, o.x, o.y) - o.r < own + font * 1.2) {
            s += 400;
            hit ??= o;
          }
        for (const [px, py] of [[b.x, b.y], [b.x + w, b.y], [b.x, b.y + h], [b.x + w, b.y + h]] as const) {
          const e = Math.hypot(px - c, py - c) - (c - 6);
          if (e > 0) s += e * 40;
        }
        if (s < bestS) [bestS, best, bestHit, bestT] = [s, b, hit, t];
      }
      boxes.push({ ...best!, item: L });
      if (bestHit) conflicts.push([L, bestHit]);
      else if (Math.abs(Math.sin(bestT)) > 0.2 && it < iters - 5) {
        // Not a side spot: ease this dot away from its nearest neighbour to make room.
        let nb: Item | null = null;
        let nd = Infinity;
        for (const o of items) {
          const dd = o === L ? Infinity : Math.hypot(o.x - L.x, o.y - L.y);
          if (dd < nd) [nd, nb] = [dd, o];
        }
        if (nb) conflicts.push([L, nb]);
      }
    }
    if (!conflicts.length) break;
    for (const [L, o] of conflicts) {
      const dx = L.x - o.x;
      const dy = L.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      L.x += (dx / d) * 3;
      L.y += (dy / d) * 3;
      if (!o.fixed && o.text) {
        (o as Item).x -= (dx / d) * 2;
        (o as Item).y -= (dy / d) * 2;
      }
    }
  }

  const pct = (v: number) => Math.round((v / S) * 10000) / 100;
  return boxes.map((b) => {
    const L = b.item;
    const anchor: PlacedCountry["anchor"] = b.x + b.w <= L.x ? "end" : b.x >= L.x ? "start" : "middle";
    // Browsers add the letter spacing after the last letter too, so shift for it.
    const lsx = z.ls * font;
    const ax = anchor === "end" ? b.x + b.w + lsx : anchor === "start" ? b.x : b.x + b.w / 2 + lsx / 2;
    const bearing = ((Math.atan2(L.x - c, c - L.y) * 180) / Math.PI + 360) % 360;
    return { code: L.code, dx: pct(L.x), dy: pct(L.y), lx: pct(ax), ly: pct(b.y + b.h / 2), anchor, bearing };
  });
}
