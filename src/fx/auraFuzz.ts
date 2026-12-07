/**
 * The fuzz aura, after Gotenks's ki charge (owner, 2026-12-07): no flames, a
 * cloud close round him whose edge frays — humps a few px across and a fine
 * fringe over them, somewhere else each phase — and stray specks floating
 * off it. Its fray runs round the middle nearest each px, so its fringe
 * points out from each part of him. A mode of the big aura (`auraBig.ts`):
 * its middles, spread, rounding and rim are the big aura's. Pure.
 */

/** How far the edge stands out past the spread (`out` px at most), how wide its humps are (`grain` px), how much of it is fine fringe (`rough`, 0–1); how many specks float off it (`specks`, a share of the px in reach) and how far (`reach` px). */
export interface Fuzz {
  out: number;
  grain: number;
  rough: number;
  specks: number;
  reach: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** Smooth noise in [0, 1) at `x`, `y`: rolls on a lattice `grain` px apart, eased between. */
export function humps(x: number, y: number, grain: number, seed: number): number {
  const gx = x / grain, gy = y / grain;
  const ix = Math.floor(gx), iy = Math.floor(gy);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const fx = ease(gx - ix), fy = ease(gy - iy);
  const at = (i: number, j: number) => roll(ix + i, iy + j, seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return top + (bottom - top) * fy;
}

/** How far past the spread a px may lie and still be the cloud, at angle `a` (radians) round its nearest middle, in phase `phase`: humps along the round, fine rays out. */
export function fuzzAt(fuzz: Fuzz, a: number, phase: number, seed: number): number {
  // a radian of the round as long as 30 px
  const coarse = humps(a * 30, 0, Math.max(1, fuzz.grain), seed + 31 * phase);
  const fine = roll(Math.floor(a * 40), phase, seed + 977);
  return fuzz.out * ((1 - fuzz.rough) * coarse + fuzz.rough * fine);
}

/** Whether px `x`, `y`, `far` px from him and off the cloud, is a speck floating off it in phase `phase`. */
export function speckAt(fuzz: Fuzz, spread: number, x: number, y: number, far: number, phase: number, seed: number): boolean {
  if (far <= spread || far > spread + fuzz.out + fuzz.reach) return false;
  return roll(x, y, seed + 7919 * (phase + 1)) < fuzz.specks;
}
