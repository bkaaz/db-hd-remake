/**
 * The big aura: a field of light standing off his body, its edge torn into
 * flames — tallest above his head — and rimmed in a second colour, as
 * Vegetto's ki charge draws it (his 20-22, owner 2026-12-07). The flames
 * move from one phase to the next, the drawing the same. Pure: its px.
 */

import { distanceTo, grown, holesFilled } from "../sprites/mask";
import { candleInto, type Candle } from "./auraCandle";
import { columnField, inStreak, type Column } from "./auraColumn";
import { contourField, inStreak as inContourStreak, originOf, type Contour } from "./auraContour";
import { spikesOnHim } from "./auraSpikes";
import { fuzzAt, speckAt, type Fuzz } from "./auraFuzz";
import type { AuraPx } from "./aura";

export interface BigAura {
  /** Px the field stands off his shape, and px its shape rounds over first. */
  spread: number;
  round: number;
  /**
   * The flames round its edge: how many, how tall and how wide (a share of
   * the circle), how much taller they stand above him, 0..2, and how far their
   * ways are drawn up, 0 all round him to 1 all straight up (owner, 2026-12-07).
   */
  flames: { count: number; tall: number; wide: number; rise: number; upward?: number };
  /** Px of the second colour round its edge. */
  rim: number;
  /**
   * Middles it goes out from: his px gathered into this many heaps (his legs,
   * arms, body, head, as they fall), each px round him going with the
   * nearest, so their auras meet without one over another (owner,
   * 2026-12-07: from one middle his legs and arms had few flames). 1: one.
   */
  centres?: number;
  /**
   * No px of him farther than this from a middle: where one is, a middle is
   * added there — at the ends of his thin parts, his arms, which the heaps
   * miss (owner, 2026-12-07: a dead stretch with no flames by them). 0: none.
   */
  cover?: number;
  /**
   * His far ends — his fists, his feet — get a middle each: in each middle's
   * share of him, the px farthest from it, where farther than this, a middle
   * of its own (owner, 2026-12-07). 0: none.
   */
  tips?: number;
  /** A candle instead of flames round its edge: a tear from each middle, all one flame pointing up (`auraCandle.ts`). */
  candle?: Candle;
  /** A fraying cloud instead of flames, its specks floating off it, as Gotenks's charge (`auraFuzz.ts`). */
  fuzz?: Fuzz;
  /** One column behind him, a crown of spikes on it and streaks up inside, as Goku's own charge (`auraColumn.ts`). */
  column?: Column;
  /** A band round his outline drawn up, the candle's tears running up it, all one size (`auraContour.ts`). */
  contour?: Contour;
  /** The middles low on him — in the lowest `low` of his height — send their flames up only, none sideways down nor down, and stand their field `lowSpread` px off him (owner, 2026-12-07). */
  upFromLow?: boolean;
  low?: number;
  lowSpread?: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** How far past `spread` its edge reaches at angle `a` (0 up, clockwise, radians), in phase `phase`; with `upOnly`, no flame that points down. */
export function flameAt(big: BigAura, a: number, phase: number, seed: number, upOnly = false): number {
  let reach = 0;
  for (let k = 0; k < big.flames.count; k++) {
    // its way round him, drawn `upward` of the way to straight up
    const round = 2 * Math.PI * roll(k, phase, seed);
    const signed = round > Math.PI ? round - 2 * Math.PI : round;
    const lifted = signed * (1 - (big.flames.upward ?? 0));
    const at = lifted < 0 ? lifted + 2 * Math.PI : lifted;
    // up only: within 60° of straight up — sideways from a middle by the floor ran along it
    if (upOnly && Math.cos(at) < 0.5) continue;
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
 * His px (`mask`, `W` wide) gathered into `k` heaps, their middles: the first
 * the px nearest his middle, each next the px farthest from those chosen,
 * then settled a few rounds, each middle moved to the middle of its heap.
 */
export function centresOf(mask: Uint8Array, W: number, k: number): [number, number][] {
  const px: [number, number][] = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) px.push([i % W + 0.5, Math.floor(i / W) + 0.5]);
  if (px.length === 0) return [];
  const mx = px.reduce((s, p) => s + p[0], 0) / px.length, my = px.reduce((s, p) => s + p[1], 0) / px.length;
  const d2 = (a: [number, number], b: [number, number]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const centres: [number, number][] = [px.reduce((best, p) => (d2(p, [mx, my]) < d2(best, [mx, my]) ? p : best))];
  while (centres.length < Math.min(Math.max(1, Math.round(k)), px.length)) {
    centres.push(px.reduce((best, p) => (Math.min(...centres.map((c) => d2(p, c))) > Math.min(...centres.map((c) => d2(best, c))) ? p : best)));
  }
  for (let round = 0; round < 8; round++) {
    const sums = centres.map(() => [0, 0, 0]);
    for (const p of px) {
      let near = 0;
      for (let c = 1; c < centres.length; c++) if (d2(p, centres[c]) < d2(p, centres[near])) near = c;
      sums[near][0] += p[0];
      sums[near][1] += p[1];
      sums[near][2]++;
    }
    sums.forEach(([x, y, n], c) => n > 0 && (centres[c] = [x / n, y / n]));
  }
  return centres;
}

/**
 * The middles of his shape (`mask`, `W` wide) the aura goes out from: its
 * heaps' (`centresOf`), then, while a px of him is farther than `big.cover`
 * from them all, a middle added where the farthest is — moved in to the
 * middle of his px round it, so it sits in the thin part, not at its tip.
 */
export function middlesOf(mask: Uint8Array, W: number, big: BigAura): { at: [number, number]; added: boolean }[] {
  const out = centresOf(mask, W, big.centres ?? 1).map((at) => ({ at, added: false }));
  const cover = big.cover ?? 0;
  if (out.length === 0) return out;
  const px: [number, number][] = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) px.push([(i % W) + 0.5, Math.floor(i / W) + 0.5]);
  const near = (p: [number, number]) => Math.min(...out.map(({ at }) => Math.hypot(p[0] - at[0], p[1] - at[1])));
  for (let added = 0; added < 12 && cover > 0; added++) {
    let far = px[0], d = -1;
    for (const p of px) {
      const n = near(p);
      if (n > d) [far, d] = [p, n];
    }
    if (d <= cover) break;
    const round = px.filter((p) => Math.hypot(p[0] - far[0], p[1] - far[1]) <= cover / 2);
    out.push({ at: [round.reduce((s, p) => s + p[0], 0) / round.length, round.reduce((s, p) => s + p[1], 0) / round.length], added: true });
  }
  return withTips(px, out, big.tips ?? 0);
}

/** `middles` and one at each far end of his px: in each middle's share of them, the farthest, where farther than `tips` — moved a third of the way in. */
function withTips(px: [number, number][], middles: { at: [number, number]; added: boolean }[], tips: number): { at: [number, number]; added: boolean }[] {
  if (tips <= 0) return middles;
  const ends = middles.map(() => ({ p: null as [number, number] | null, d: tips }));
  for (const p of px) {
    let c = 0;
    for (let j = 1; j < middles.length; j++) if (Math.hypot(p[0] - middles[j].at[0], p[1] - middles[j].at[1]) < Math.hypot(p[0] - middles[c].at[0], p[1] - middles[c].at[1])) c = j;
    const d = Math.hypot(p[0] - middles[c].at[0], p[1] - middles[c].at[1]);
    if (d > ends[c].d) ends[c] = { p, d };
  }
  const added = ends.flatMap(({ p }, c) => (p ? [{ at: [p[0] + (middles[c].at[0] - p[0]) / 3, p[1] + (middles[c].at[1] - p[1]) / 3] as [number, number], added: true }] : []));
  return [...middles, ...added];
}

/** Which of `centres` are low on his shape (`mask`, `W` wide), in its lowest `big.low` — those that send flames up only — where `big.upFromLow` asks. */
export function lowCentres(mask: Uint8Array, W: number, centres: [number, number][], big: BigAura): boolean[] {
  if (!big.upFromLow) return centres.map(() => false);
  let top = Infinity, bottom = -Infinity;
  for (let i = 0; i < mask.length; i++) if (mask[i]) [top, bottom] = [Math.min(top, Math.floor(i / W)), Math.max(bottom, Math.floor(i / W) + 1)];
  const line = bottom - (bottom - top) * (big.low ?? 0.35);
  return centres.map(([, y]) => y >= line);
}

/**
 * The big aura's px round his shape (`body`, a `W` by `H` mask, already padded
 * by `pad` round the drawing), its colours `[field, rim]`.
 */
export function bigAuraOf(body: Uint8Array, W: number, H: number, pad: number, big: BigAura, colours: string[], phase: number, seed: number, phases = 1): AuraPx[] {
  const shape = big.round > 0 ? grown(grown(body, W, H, big.round, 1), W, H, big.round, 0) : body;
  const centres = middlesOf(shape, W, big).map(({ at }) => at);
  if (centres.length === 0) return [];
  const upOnly = lowCentres(shape, W, centres, big);
  // the field: px no farther from his shape than the spread and the flame at their angle from the middle nearest them, each middle its own flames
  const far = distanceTo(shape, W, H);
  const field = big.contour ? contourField(shape, W, H, big.contour, centres, phase, phases, seed) : big.column ? columnField(shape, W, H, big.column, big.spread, centres, phase, seed) : new Uint8Array(W * H);
  for (let y = 0; y < H && !big.column && !big.contour; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let c = 0;
      for (let j = 1; j < centres.length; j++) if ((x - centres[j][0]) ** 2 + (y - centres[j][1]) ** 2 < (x - centres[c][0]) ** 2 + (y - centres[c][1]) ** 2) c = j;
      // the field stands off him less by his feet
      const spread = upOnly[c] ? (big.lowSpread ?? big.spread) : big.spread;
      if (far[i] <= spread) field[i] = 1;
      else if (big.fuzz) {
        const a = Math.atan2(x + 0.5 - centres[c][0], centres[c][1] - y - 0.5);
        if (far[i] <= spread + fuzzAt(big.fuzz, a + Math.PI, phase, seed + 101 * c)) field[i] = 1;
      } else if (!big.candle) {
        const a = Math.atan2(x + 0.5 - centres[c][0], centres[c][1] - y - 0.5);
        if (far[i] <= spread + flameAt(big, a < 0 ? a + 2 * Math.PI : a, phase, seed + 101 * c, upOnly[c])) field[i] = 1;
      }
    }
  }
  if (big.candle) candleInto(field, shape, W, H, centres, big.candle, phase, seed);
  // where two flames met they left a speck shut in between
  field.set(holesFilled(field, W, H));
  // its rim: the field's px within `rim` of its outside
  const inner = big.rim > 0 ? grown(field, W, H, big.rim, 0) : field;
  const out: AuraPx[] = [];
  const [ox, oy] = big.contour ? originOf(shape, W, H) : [0, 0];
  for (let i = 0; i < W * H; i++) {
    if (!field[i] || body[i]) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    const streak = inner[i] && (big.contour ? inContourStreak(big.contour, x - ox, y - oy, phase, phases, seed) : big.column && inStreak(big.column, x, y, phase, seed));
    out.push({ x: (i % W) - pad, y: Math.floor(i / W) - pad, colour: streak ? (colours[2] ?? colours[1] ?? colours[0]) : inner[i] ? colours[0] : (colours[1] ?? colours[0]) });
  }
  // the spikes on him, over his px: edges and cores
  const onHim = big.contour?.byHim;
  if (onHim?.on) {
    const marks = spikesOnHim(body, W, H, onHim, big.contour!.size, [ox, oy], phase, phases, seed + 211);
    for (let i = 0; i < W * H; i++) {
      if (!marks[i]) continue;
      const colour = marks[i] === 2 ? (onHim.core ?? colours[0]) : (onHim.colour ?? colours[1] ?? colours[0]);
      out.push({ x: (i % W) - pad, y: Math.floor(i / W) - pad, colour, over: true });
    }
  }
  // specks floating off the cloud, in the rim's colour
  if (big.fuzz) {
    for (let i = 0; i < W * H; i++) {
      const [x, y] = [i % W, Math.floor(i / W)];
      if (!field[i] && speckAt(big.fuzz, big.spread, x, y, far[i], phase, seed)) out.push({ x: x - pad, y: y - pad, colour: colours[1] ?? colours[0] });
    }
  }
  return out;
}
