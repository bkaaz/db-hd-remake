/**
 * Where the combo break's ring is drawn round its middle (owner, 2026-12-07):
 * none over his head nor under his feet (`gaps`), and the rest in `pieces` —
 * arcs of rolled lengths with rolled gaps between, each thinning out to
 * nothing at its ends rather than cut off square. Pure.
 */

import { DITHER_LEVELS, ditherKeeps } from "./dither";
import type { ShockLook } from "./shock";

/** How many arcs, how much of the round the gaps between them take (0–1), over how many degrees an arc's end thins out, and the seed its lengths are rolled from. */
export interface Pieces {
  count: number;
  gaps: number;
  taper: number;
  seed: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** The arcs `[from, to]`, degrees clockwise from straight up, `to` past 360 where one runs over it. */
export function arcsOf(pieces: Pieces): [number, number][] {
  const n = Math.max(1, Math.round(pieces.count));
  const lengths = Array.from({ length: n }, (_, i) => 0.6 + 0.8 * roll(i, 1, pieces.seed));
  const apart = Array.from({ length: n }, (_, i) => 0.4 + 1.2 * roll(i, 2, pieces.seed));
  const [sumL, sumA] = [lengths.reduce((s, v) => s + v, 0), apart.reduce((s, v) => s + v, 0)];
  const share = Math.min(0.95, Math.max(0, pieces.gaps));
  const arcs: [number, number][] = [];
  let at = 360 * roll(0, 3, pieces.seed);
  for (let i = 0; i < n; i++) {
    const long = (lengths[i] / sumL) * 360 * (1 - share);
    arcs.push([at, at + long]);
    at += long + (apart[i] / sumA) * 360 * share;
  }
  return arcs;
}

/** Whether px `x`, `y` from its middle (y down) is out of the gaps over his head and under his feet. */
export function outOfGaps(look: ShockLook, x: number, y: number): boolean {
  if (!look.gaps) return true;
  // degrees from straight up
  const from = (Math.atan2(Math.abs(x), -y) * 180) / Math.PI;
  return from >= look.gaps.top && from <= 180 - look.gaps.bottom;
}

/** Whether its ring, `width` px thick, keeps px `x`, `y`, `depth` px in from its outside: out of its gaps, on an arc, and within what is left of the arc's thickness toward its end. */
export function ringKeeps(look: ShockLook, x: number, y: number, depth: number, width: number): boolean {
  if (!outOfGaps(look, x, y)) return false;
  const pieces = look.pieces;
  if (!pieces) return true;
  const deg = (((Math.atan2(x, -y) * 180) / Math.PI) % 360 + 360) % 360;
  for (const [from, to] of arcsOf(pieces)) {
    for (const d of [deg, deg + 360]) {
      if (d < from || d > to) continue;
      // how much of its thickness is left this near its end: 1 inside, to 0 at the end
      const left = pieces.taper > 0 ? Math.min(1, Math.min(d - from, to - d) / pieces.taper) : 1;
      if (depth >= Math.max(1, width) * left) return false;
      // thinner than a px: fewer of them
      return left >= 0.5 || ditherKeeps(Math.round(left * 2 * DITHER_LEVELS), x, y);
    }
  }
  return false;
}
