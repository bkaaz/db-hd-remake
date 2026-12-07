/**
 * The big aura: a field of light standing off his body, its edge torn into
 * flames — tallest above his head — and rimmed in a second colour, as
 * Vegetto's ki charge draws it (his 20-22, owner 2026-12-07). The flames
 * move from one phase to the next, the drawing the same. Pure: its px.
 */

import { distanceTo, grown } from "../sprites/mask";
import type { AuraPx } from "./aura";

export interface BigAura {
  /** Px the field stands off his shape, and px its shape rounds over first. */
  spread: number;
  round: number;
  /**
   * The flames round its edge, each from its own place on it: how many, how
   * tall and how wide (a share of the edge's length), how much taller the more they point up, 0..3; how
   * much they lean up, 0 straight out from him to 1 all up; and how much those
   * low on him lean down instead, more the nearer his feet (owner,
   * 2026-12-07: at his feet they went sideways; spreading down from them is
   * wanted too).
   */
  flames: { count: number; tall: number; wide: number; rise: number; up?: number; down?: number };
  /** Px of the second colour round its edge. */
  rim: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** A unit vector `v` turned `t` of the way towards `to`. */
function towards([vx, vy]: [number, number], [tx, ty]: [number, number], t: number): [number, number] {
  const x = vx + (tx - vx) * t, y = vy + (ty - vy) * t;
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

/**
 * Which way a flame points from the field's edge: out from him (`out`),
 * leant up by `up`, and down by `down` the lower on him it rises (`low`, 0
 * at his top, 1 at his feet).
 */
export function flameWay(out: [number, number], low: number, flames: BigAura["flames"]): [number, number] {
  const up = towards(out, [0, -1], (flames.up ?? 0) * (1 - low));
  return towards(up, [0, 1], (flames.down ?? 0) * low);
}

/**
 * The big aura's px round his shape (`body`, a `W` by `H` mask, already padded
 * by `pad` round the drawing), its colours `[field, rim]`.
 */
export function bigAuraOf(body: Uint8Array, W: number, H: number, pad: number, big: BigAura, colours: string[], phase: number, seed: number): AuraPx[] {
  const shape = big.round > 0 ? grown(grown(body, W, H, big.round, 1), W, H, big.round, 0) : body;
  if (!shape.some((v) => v)) return [];
  const far = distanceTo(shape, W, H);
  const field = new Uint8Array(W * H);
  // the field: px no farther from his shape than the spread
  let top = H, bottom = 0;
  for (let i = 0; i < W * H; i++) {
    if (far[i] <= big.spread) field[i] = 1;
    if (shape[i]) [top, bottom] = [Math.min(top, Math.floor(i / W)), Math.max(bottom, Math.floor(i / W))];
  }
  // the field's edge: its px with one beside them outside it — where the flames rise from, all round him, not from one middle
  const edge: number[] = [];
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = Math.floor(i / W);
    if (field[i] && x > 0 && y > 0 && x < W - 1 && y < H - 1 && (!field[i - 1] || !field[i + 1] || !field[i - W] || !field[i + W])) edge.push(i);
  }
  // the flames: pointed, each from a px of the edge, the way `flameWay` gives
  for (let k = 0; k < big.flames.count && edge.length > 0; k++) {
    const from = edge[Math.floor(roll(k, phase, seed) * edge.length)];
    const bx = (from % W) + 0.5, by = Math.floor(from / W) + 0.5;
    // out from him there: the way his distance grows
    const ix = from % W, iy = Math.floor(from / W);
    const g = (dx: number, dy: number) => far[Math.min(H - 1, Math.max(0, iy + dy)) * W + Math.min(W - 1, Math.max(0, ix + dx))];
    const gx = g(1, 0) - g(-1, 0), gy = g(0, 1) - g(0, -1);
    const out: [number, number] = Math.hypot(gx, gy) > 0 ? [gx / Math.hypot(gx, gy), gy / Math.hypot(gx, gy)] : [0, -1];
    const way = flameWay(out, Math.min(1, Math.max(0, (by - top) / Math.max(1, bottom - top))), big.flames);
    const tall = big.flames.tall * (0.5 + roll(phase, k, seed + 7)) * (1 + big.flames.rise * Math.max(0, -way[1]));
    // as wide as its share of the edge round him
    const half = Math.max(1, (big.flames.wide * edge.length) / 2);
    const R = Math.ceil(tall + half + 1);
    for (let y = Math.floor(by) - R; y <= by + R; y++) {
      for (let x = Math.floor(bx) - R; x <= bx + R; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const vx = x + 0.5 - bx, vy = y + 0.5 - by;
        const along = vx * way[0] + vy * way[1], across = Math.abs(vx * way[1] - vy * way[0]);
        if (along >= -1 && along <= tall && across <= half * (1 - Math.max(0, along) / tall)) field[y * W + x] = 1;
      }
    }
  }
  // its rim: the field's px within `rim` of its outside
  const inner = big.rim > 0 ? grown(field, W, H, big.rim, 0) : field;
  const out: AuraPx[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!field[i] || body[i]) continue;
    out.push({ x: (i % W) - pad, y: Math.floor(i / W) - pad, colour: inner[i] ? colours[0] : (colours[1] ?? colours[0]) });
  }
  return out;
}
