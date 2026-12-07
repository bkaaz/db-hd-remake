/**
 * The big aura: a field of light standing off his body, its edge torn into
 * flames — tallest above his head — and rimmed in a second colour, as
 * Vegetto's ki charge draws it (his 20-22, owner 2026-12-07). The flames
 * move from one phase to the next, the drawing the same. Pure: its px.
 */

import { grown } from "../sprites/mask";
import type { AuraPx } from "./aura";

export interface BigAura {
  /** Px the field stands off his shape, and px its shape rounds over first. */
  spread: number;
  round: number;
  /** The flames round its edge: how many, how tall and how wide (a share of the circle), and how much taller they stand above him, 0..2. */
  flames: { count: number; tall: number; wide: number; rise: number };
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

/** How far past `spread` its edge reaches at angle `a` (0 up, clockwise, radians), in phase `phase`. */
export function flameAt(big: BigAura, a: number, phase: number, seed: number): number {
  let reach = 0;
  for (let k = 0; k < big.flames.count; k++) {
    const at = 2 * Math.PI * roll(k, phase, seed);
    const tall = big.flames.tall * (0.5 + roll(phase, k, seed + 7));
    let off = Math.abs(a - at) % (2 * Math.PI);
    if (off > Math.PI) off = 2 * Math.PI - off;
    const width = Math.PI * big.flames.wide;
    // a pointed flame, and taller the more it stands above him
    const up = Math.max(0, Math.cos(at));
    if (off < width) reach = Math.max(reach, tall * (1 + big.flames.rise * up) * (1 - off / width));
  }
  return reach;
}

/**
 * The big aura's px round his shape (`body`, a `W` by `H` mask, already padded
 * by `pad` round the drawing), its colours `[field, rim]`.
 */
export function bigAuraOf(body: Uint8Array, W: number, H: number, pad: number, big: BigAura, colours: string[], phase: number, seed: number): AuraPx[] {
  const shape = big.round > 0 ? grown(grown(body, W, H, big.round, 1), W, H, big.round, 0) : body;
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < W * H; i++) if (shape[i]) (sx += i % W, sy += Math.floor(i / W), n++);
  if (n === 0) return [];
  const cx = sx / n, cy = sy / n;
  // the field: px no farther from his shape than the spread and the flame at their angle from his middle
  const near = grown(shape, W, H, big.spread, 1);
  const field = new Uint8Array(W * H);
  const reachOut = big.spread + big.flames.tall * 1.5 * (1 + big.flames.rise) + 1;
  const far = grown(shape, W, H, reachOut, 1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!far[i]) continue;
      if (near[i]) {
        field[i] = 1;
        continue;
      }
      const a = Math.atan2(x - cx, cy - y);
      const extra = flameAt(big, a < 0 ? a + 2 * Math.PI : a, phase, seed);
      if (extra <= 0) continue;
      // within reach: as far from his shape as the spread and the flame allow
      let d = Infinity;
      const R = Math.ceil(big.spread + extra);
      for (let dy = -R; dy <= R && d > 0; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && shape[yy * W + xx]) d = Math.min(d, Math.hypot(dx, dy));
      }
      if (d <= big.spread + extra) field[i] = 1;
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
