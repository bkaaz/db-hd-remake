/**
 * The contour aura (owner, 2026-12-07): a band round his outline, drawn out
 * only upward — over his head, over his fists — so nothing under his arm
 * swells, as the column's did; the candle's tears all along it, each born,
 * growing, rising and dying in turn so its flames run up; streaks running up
 * inside. One size, `size` px off him, and every other length a share of it:
 * one slider brings it all closer or farther. A mode of the big aura
 * (`auraBig.ts`): its middles and rim are the big aura's. Pure.
 */

import { distanceTo, grown, holesFilled } from "../sprites/mask";
import { tearInto } from "./auraCandle";
import { spikesInto, type Spikes } from "./auraSpikes";

/**
 * `size` px off him; drawn up `lift` of it — all but his legs, the lowest
 * `legs` share of him, so a gap stays between them — its notches rounded over
 * `round` of it. Flames `tall` and `width` of it, one every `every` of it, `curve`
 * how fast they draw to a point, swaying `sway` of it, leaning out from
 * their middle `fan` of it, the low ones shorter by `top` (0 none, 1 none at
 * his feet), their feet sunk `sink` of it in from its edge — so a flame that
 * rose off it still grows out of it rather than floating apart (owner,
 * 2026-12-07); less than 0 out past it. Streaks in a share `share` of its columns, `len` of it long.
 */
export interface Contour {
  size: number;
  lift: number;
  legs?: number;
  round: number;
  flames: { tall: number; width: number; every: number; curve: number; sway: number; fan: number; top: number; sink?: number };
  streaks: { share: number; len: number };
  /** Sharp spikes in place of its tears, as Vegetto's charge (`auraSpikes.ts`). */
  spikes?: Spikes;
  /** More spikes, off him into its field, in their own colour (the rim's if none) — on when `on` (owner, 2026-12-07). */
  byHim?: Spikes & { on: boolean; colour?: string };
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** `mask` drawn up `by` px: each px with one of `mask` within `by` below it. */
export function drawnUp(mask: Uint8Array, W: number, H: number, by: number): Uint8Array {
  const out = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) {
    let below = Infinity;
    for (let y = H - 1; y >= 0; y--) {
      below = mask[y * W + x] ? 0 : below + 1;
      if (below <= by) out[y * W + x] = 1;
    }
  }
  return out;
}

/**
 * Where its flames and streaks are counted from: the middle of his width, at
 * his feet. A move plays several drawings of him; counted from the picture's
 * corner its flames would be other ones on each, and jump.
 */
export function originOf(shape: Uint8Array, W: number, H: number): [number, number] {
  let left = W, right = 0, feet = 0;
  for (let i = 0; i < W * H; i++) if (shape[i]) [left, right, feet] = [Math.min(left, i % W), Math.max(right, i % W), Math.max(feet, Math.floor(i / W))];
  return [Math.round((left + right) / 2), feet];
}

/** The px its flames grow from: on its edge, none on its underside, the one nearest the middle of each cell `every` px wide counted from `origin` — the cell its name, the same on every drawing. */
function roots(field: Uint8Array, far: Float64Array, W: number, H: number, every: number, [ox, oy]: [number, number]): { x: number; y: number; out: [number, number]; cell: [number, number] }[] {
  const best = new Map<string, { x: number; y: number; out: [number, number]; cell: [number, number]; d: number }>();
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!field[i] || (field[i - 1] && field[i + 1] && field[i - W] && field[i + W])) continue;
      // which way is out: up the distance from him
      const [nx, ny] = [far[i + 1] - far[i - 1], far[i + W] - far[i - W]];
      if (ny > 0.7 * Math.hypot(nx, ny)) continue;
      const cell: [number, number] = [Math.floor((x - ox) / every), Math.floor((y - oy) / every)];
      const d = (x - ox - (cell[0] + 0.5) * every) ** 2 + (y - oy - (cell[1] + 0.5) * every) ** 2;
      const key = `${cell[0]},${cell[1]}`;
      const n = Math.hypot(nx, ny) || 1;
      if (!best.has(key) || d < best.get(key)!.d) best.set(key, { x, y, out: [nx / n, ny / n], cell, d });
    }
  }
  return [...best.values()];
}

/** The aura's field round `shape` (`W` by `H`) in phase `phase` of `phases`. */
export function contourField(shape: Uint8Array, W: number, H: number, c: Contour, middles: [number, number][], phase: number, phases: number, seed: number): Uint8Array {
  const r = Math.round(c.round * c.size);
  const closed = r > 0 ? grown(grown(shape, W, H, r, 1), W, H, r, 0) : shape;
  // his legs are not drawn up: it would fill the gap between them
  let head = H, feet = 0;
  for (let i = 0; i < W * H; i++) if (closed[i]) [head, feet] = [Math.min(head, Math.floor(i / W)), Math.max(feet, Math.floor(i / W))];
  const knees = feet - (feet - head) * (c.legs ?? 0);
  const upper = closed.map((v, i) => (v && Math.floor(i / W) <= knees ? 1 : 0));
  const up = drawnUp(upper, W, H, Math.round(c.lift * c.size)).map((v, i) => v | closed[i]);
  const far = distanceTo(up, W, H);
  const field = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (far[i] <= c.size) field[i] = 1;
  let top = H, bottom = 0;
  for (let i = 0; i < W * H; i++) if (field[i]) [top, bottom] = [Math.min(top, Math.floor(i / W)), Math.max(bottom, Math.floor(i / W))];
  const f = c.flames;
  const sink = (f.sink ?? 0) * c.size;
  const [ox, oy] = originOf(shape, W, H);
  if (c.spikes) {
    // somewhere else each phase: the lattice moved
    const e = Math.max(1, c.spikes.every * c.size);
    const at = roots(field, far, W, H, e, [ox + Math.floor(roll(phase, 1, seed) * e), oy + Math.floor(roll(phase, 2, seed) * e)]);
    spikesInto(field, W, H, at, c.spikes, c.size, sink, phase, seed);
    return holesFilled(field, W, H);
  }
  const flames = roots(field, far, W, H, Math.max(1, f.every * c.size), [ox, oy]);
  flames.forEach(({ x, y, out: [nx, ny], cell: [cx, cy] }) => {
    // its life: born, grown, risen one spacing, gone — each flame at its own point of it
    const t = (phase / Math.max(1, phases) + roll(cx, cy, seed + 5)) % 1;
    const life = Math.sin(Math.PI * t);
    const high = 1 - (y - top) / Math.max(1, bottom - top);
    const tall = f.tall * c.size * life * (1 - f.top + f.top * high);
    let m = middles[0] ?? [x, y];
    for (const n of middles) if ((n[0] - x) ** 2 + (n[1] - y) ** 2 < (m[0] - x) ** 2 + (m[1] - y) ** 2) m = n;
    const out = (x - m[0]) / Math.max(1, Math.hypot(x - m[0], y - m[1]));
    // it sways along with its life, from one side to the other and back: rolled afresh each phase it jumped (owner, 2026-12-07)
    const lean = c.size * (f.fan * out + f.sway * Math.sin(2 * Math.PI * (t + roll(cx, cy, seed + 9))));
    tearInto(field, W, H, [x + 0.5 - nx * sink, y + 0.5 - ny * sink - t * f.every * c.size], f.width * c.size * (0.5 + 0.5 * life), tall, f.curve, lean);
  });
  return holesFilled(field, W, H);
}

/** The px of the spikes off him (`c.byHim`) round `shape` in phase `phase`: rooted on his edge, out of it and toward straight up, somewhere else each phase; none when off. */
export function byHimOf(shape: Uint8Array, W: number, H: number, c: Contour, phase: number, seed: number): Uint8Array {
  const out = new Uint8Array(W * H);
  const s = c.byHim;
  if (!s?.on) return out;
  // his edge is the clear px by him: the roots stand just off him, pointing away
  const near = distanceTo(shape, W, H);
  const ring = Uint8Array.from(near, (d) => (d <= 1 ? 1 : 0));
  const e = Math.max(1, s.every * c.size);
  const [ox, oy] = originOf(shape, W, H);
  const at = roots(ring, near, W, H, e, [ox + Math.floor(roll(phase, 3, seed) * e), oy + Math.floor(roll(phase, 4, seed) * e)]);
  spikesInto(out, W, H, at, s, c.size, 0, phase, seed + 211);
  return out;
}

/** Whether px `x`, `y` inside it, counted from `originOf`, is in a streak in phase `phase` of `phases`: dashes on and off that run up a whole period each round of the phases. */
export function inStreak(c: Contour, x: number, y: number, phase: number, phases: number, seed: number): boolean {
  if (roll(x, 1, seed + 17) >= c.streaks.share) return false;
  const period = Math.max(2, Math.round(2 * c.streaks.len * c.size));
  const at = (((y + Math.floor(roll(x, 2, seed) * period) + Math.round((phase * period) / Math.max(1, phases))) % period) + period) % period;
  return at < period / 2;
}
