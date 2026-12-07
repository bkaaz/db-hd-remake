/**
 * Spikes for the contour aura, after Vegetto's ki charge (owner,
 * 2026-12-07): short sharp triangles all along its edge, pointing out from
 * it and drawn toward straight up, each phase somewhere else and of another
 * length — the cartridge's few pictures a charge, not a smooth flow. In
 * place of the contour's tears. Pure.
 */

/** Spikes `tall` and `width` (half their foot) × the contour's size, one every `every` of it, pointing `up` of the way from out of its edge to straight up, their lengths rolled from `1 - vary` to 1 of `tall`. */
export interface Spikes {
  tall: number;
  width: number;
  every: number;
  up: number;
  vary: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** Whether `dx`, `dy` from a spike's foot is in it: `long` along `[ux, uy]`, `half` wide at its foot, drawn to a point. */
export function inSpike(dx: number, dy: number, ux: number, uy: number, long: number, half: number): boolean {
  const along = dx * ux + dy * uy;
  if (along < 0 || along > long) return false;
  return Math.abs(dx * uy - dy * ux) <= half * (1 - along / long);
}

/** A spike at each of `roots` set into `field` (`W` by `H`), in phase `phase`: `out` the way out of the edge there, its foot sunk `sink` px in. */
export function spikesInto(field: Uint8Array, W: number, H: number, roots: { x: number; y: number; out: [number, number]; cell: [number, number] }[], spikes: Spikes, size: number, sink: number, phase: number, seed: number): void {
  for (const { x, y, out: [nx, ny], cell: [cx, cy] } of roots) {
    // out of the edge, drawn toward straight up
    const [vx, vy] = [nx * (1 - spikes.up), ny * (1 - spikes.up) - spikes.up];
    const n = Math.hypot(vx, vy) || 1;
    const [ux, uy] = [vx / n, vy / n];
    const long = spikes.tall * size * (1 - spikes.vary * roll(cx, cy, seed + 61 * (phase + 1)));
    const half = spikes.width * size;
    const [fx, fy] = [x + 0.5 - nx * sink, y + 0.5 - ny * sink];
    const reach = Math.ceil(long + half) + 1;
    for (let py = Math.max(0, Math.floor(fy - reach)); py <= Math.min(H - 1, fy + reach); py++) {
      for (let px = Math.max(0, Math.floor(fx - reach)); px <= Math.min(W - 1, fx + reach); px++) {
        if (inSpike(px + 0.5 - fx, py + 0.5 - fy, ux, uy, long, half)) field[py * W + px] = 1;
      }
    }
  }
}

/**
 * Spikes on him (owner, 2026-12-07): rooted in his drawing, not at its edge,
 * up from his px and fanning out from his middle less the more `up` is,
 * free to reach past him; each one's edge 1 and its core 2, two colours.
 * Where they stand is rolled once, `density` of them to 100 of his px — on a
 * lattice they stood in rows and columns, rolled afresh each phase they were
 * nowhere long enough to be seen — and each grows and dies back in turn,
 * over `phases`, rising `rise` × `size` px as it lives, as flames do.
 */
export function spikesOnHim(body: Uint8Array, W: number, H: number, spikes: Spikes & { density: number; rise?: number }, size: number, [ox]: [number, number], phase: number, phases: number, seed: number): Uint8Array {
  const out = new Uint8Array(W * H);
  let left = W, right = 0;
  for (let i = 0; i < W * H; i++) if (body[i]) [left, right] = [Math.min(left, i % W), Math.max(right, i % W)];
  const half = Math.max(1, (right - left) / 2);
  for (let i = 0; i < W * H; i++) {
    const [x, y] = [i % W, Math.floor(i / W)];
    if (!body[i] || roll(x, y, seed + 7919) >= spikes.density / 100) continue;
    // its life: grown and died back once a round of the phases, from a point of it its own
    const t = (phase / Math.max(1, phases) + roll(x, y, seed + 17)) % 1;
    const long = spikes.tall * size * (1 - spikes.vary * roll(x, y, seed + 61)) * Math.sin(Math.PI * t);
    if (long < 1) continue;
    // it rises as it lives
    const [x0, y0] = [x, Math.round(y - t * (spikes.rise ?? 0) * size)];
    const [vx, vy] = [((x - ox) / half) * (1 - spikes.up), -1];
    const n = Math.hypot(vx, vy);
    const [ux, uy] = [vx / n, vy / n];
    const foot = spikes.width * size;
    const reach = Math.ceil(long + foot) + 1;
    for (let py = Math.max(0, y0 - reach); py <= Math.min(H - 1, y0 + reach); py++) {
      for (let px = Math.max(0, x0 - reach); px <= Math.min(W - 1, x0 + reach); px++) {
        if (inSpike(px - x0, py - y0, ux, uy, long, foot)) out[py * W + px] = 1;
      }
    }
  }
  // its core: the px of it whose four neighbours are of it too
  const core = out.map((v, i) => (v && out[i - 1] && out[i + 1] && out[i - W] && out[i + W] ? 2 : v));
  return core;
}
