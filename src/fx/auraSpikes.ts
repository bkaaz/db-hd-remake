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
