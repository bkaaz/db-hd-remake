/**
 * Where the combo break's ring is drawn round its middle (owner, 2026-12-07):
 * none over his head nor under his feet (`gaps`), and the rest in `pieces` —
 * arcs of rolled lengths with rolled gaps between, each thinning out to
 * nothing at its ends rather than cut off square — and `extra` arcs nearer
 * him or farther off, rolled the same. Pure.
 */

import { DITHER_LEVELS, ditherKeeps } from "./dither";
import type { ShockLook } from "./shock";

/**
 * How many arcs, how much of the round the gaps between them take (0–1), over
 * how many degrees an arc's end thins out, the seed its lengths are rolled
 * from; and `extra` arcs, as many, up to `apart` px nearer him or farther
 * off than the ring.
 */
export interface Pieces {
  count: number;
  gaps: number;
  taper: number;
  seed: number;
  extra?: { count: number; apart: number };
}

/** An arc: degrees clockwise from straight up, `to` past 360 where it runs over it, and px off the ring, less than 0 nearer him. */
export interface Arc {
  from: number;
  to: number;
  off: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** The ring's arcs, then the extra ones off it. */
export function arcsOf(pieces: Pieces): Arc[] {
  const n = Math.max(1, Math.round(pieces.count));
  const lengths = Array.from({ length: n }, (_, i) => 0.6 + 0.8 * roll(i, 1, pieces.seed));
  const apart = Array.from({ length: n }, (_, i) => 0.4 + 1.2 * roll(i, 2, pieces.seed));
  const [sumL, sumA] = [lengths.reduce((s, v) => s + v, 0), apart.reduce((s, v) => s + v, 0)];
  const share = Math.min(0.95, Math.max(0, pieces.gaps));
  const arcs: Arc[] = [];
  let at = 360 * roll(0, 3, pieces.seed);
  for (let i = 0; i < n; i++) {
    const long = (lengths[i] / sumL) * 360 * (1 - share);
    arcs.push({ from: at, to: at + long, off: 0 });
    at += long + (apart[i] / sumA) * 360 * share;
  }
  // as long as the ring's arcs are on the whole, anywhere round, nearer him or farther off
  const each = (360 * (1 - share)) / n;
  for (let i = 0; i < Math.round(pieces.extra?.count ?? 0); i++) {
    const from = 360 * roll(i, 4, pieces.seed);
    const side = roll(i, 5, pieces.seed) < 0.5 ? -1 : 1;
    arcs.push({ from, to: from + each * (0.5 + 0.7 * roll(i, 6, pieces.seed)), off: side * pieces.extra!.apart * (0.35 + 0.65 * roll(i, 7, pieces.seed)) });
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

/** Whether `arc`, `width` px thick, keeps px `x`, `y`, `depth` px in from its outside: on it, and within what is left of its thickness toward its end. */
function arcKeeps(arc: Arc, taper: number, x: number, y: number, depth: number, width: number): boolean {
  const deg = ((((Math.atan2(x, -y) * 180) / Math.PI) % 360) + 360) % 360;
  for (const d of [deg, deg + 360]) {
    if (d < arc.from || d > arc.to) continue;
    // how much of its thickness is left this near its end: 1 inside, to 0 at the end
    const left = taper > 0 ? Math.min(1, Math.min(d - arc.from, arc.to - d) / taper) : 1;
    if (depth >= Math.max(1, width) * left) return false;
    // thinner than a px: fewer of them
    return left >= 0.5 || ditherKeeps(Math.round(left * 2 * DITHER_LEVELS), x, y);
  }
  return false;
}

/** The px of its ring `radius` px round and `width` thick, from its middle: as `ring` lays a whole one, out of the gaps, in its pieces. */
export function ringPiecesPx(look: ShockLook, radius: number, width: number, ring: (radius: number, width: number) => [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  const pieces = look.pieces;
  const arcs = pieces ? arcsOf(pieces) : [{ from: 0, to: 360, off: 0 }];
  const seen = new Set<string>();
  for (const arc of arcs) {
    const r = radius + arc.off;
    if (r <= 0) continue;
    for (const [x, y] of ring(r, width)) {
      const key = `${x},${y}`;
      if (seen.has(key) || !outOfGaps(look, x, y)) continue;
      if (pieces && !arcKeeps(arc, pieces.taper, x, y, r - Math.hypot(x, y), width)) continue;
      seen.add(key);
      out.push([x, y]);
    }
  }
  return out;
}
