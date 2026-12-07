/**
 * A fighter's small aura, worked out from whatever drawing he shows rather
 * than drawn into it (owner, 2026-12-07): an outline round his shape, its
 * colours from him outwards, and small licks of flame rising from it — on
 * his upward sides most — as Vegeta's drawings have them (147, 166, 167).
 * It changes from one phase to the next, the licks moving and the colours
 * swapping, so it lives as his does. One style serves every fighter and
 * every move; its numbers are `data/fx/auras.json`, set in the Aura lab.
 * Pure: the px of a drawing's aura.
 */

import { borderOf, type Border } from "./auraBorder";
import type { Flash, Sweep } from "./auraSweep";
import { distanceTo, grown } from "../sprites/mask";
import type { Rgba } from "../sprites/png";
import { bigAuraOf, lowCentres, middlesOf, type BigAura } from "./auraBig";

export interface AuraStyle {
  /** `#rrggbb`, from him outwards: one px of outline each. */
  colours: string[];
  /** Px the outline rounds over notches in his shape (his hair's spikes). */
  smooth: number;
  /** The licks: a share of his outline's edge they rise from, how tall, px, and how much they keep to his upward sides, 0..1. */
  licks: { density: number; low: number; high: number; up: number };
  /** Phases it goes through, frames each, and whether its colours swap from one to the next. */
  phases: number;
  every: number;
  swap: boolean;
  seed: number;
  /** `#rrggbb` of his drawing left out of his shape: the shadow some drawings carry under his feet (owner, 2026-12-07). */
  ignore?: string[];
  /** A big aura instead, standing off him with flames round it, as Vegetto's charge (`auraBig.ts`). */
  big?: BigAura;
  /** Only a border round him, its holes filled, in place of all else (`auraBorder.ts`). */
  border?: Border;
  /** A white band sweeping up through him (`auraSweep.ts`). */
  sweep?: Sweep;
  /** All of him flashing white now and then (`auraSweep.ts`). */
  flash?: Flash;
}

/** A px of the aura: where, from the drawing's top left (it may stand above or beside it), and its colour. */
export interface AuraPx {
  x: number;
  y: number;
  colour: string;
  /** Drawn over him rather than behind: the spikes on him. */
  over?: boolean;
}

const AROUND: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NEAR: [number, number][] = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** The box `[left, top, right, bottom)` round `px`, with `[left, top, right, bottom]` as the least it holds; walked, as a ball's px are too many to spread into Math.min. */
export function boundsOf(px: readonly { x: number; y: number }[], least: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]): [number, number, number, number] {
  let [left, top, right, bottom] = least;
  for (const p of px) [left, top, right, bottom] = [Math.min(left, p.x), Math.min(top, p.y), Math.max(right, p.x + 1), Math.max(bottom, p.y + 1)];
  return [left, top, right, bottom];
}

/** `style` standing `by` px farther off him (less than 0, closer): a contour's size, a big aura's spread; a small one as it is. */
export function resized(style: AuraStyle, by: number): AuraStyle {
  const big = style.big;
  if (style.border && by !== 0) return { ...style, border: { ...style.border, width: Math.max(0, style.border.width + by) } };
  if (!big || by === 0) return style;
  if (big.contour) return { ...style, big: { ...big, contour: { ...big.contour, size: Math.max(1, big.contour.size + by) } } };
  return { ...style, big: { ...big, spread: Math.max(0, big.spread + by) } };
}

/** How far off him `style` stands: a border's width, a contour's size, a big aura's spread. */
export function sizeOf(style: AuraStyle): number {
  return style.border?.width ?? style.big?.contour?.size ?? style.big?.spread ?? 0;
}

/**
 * `style` grown, `frame` frames into its aura, from `grow.from` px off him to
 * as far as it goes — its ball whole, else its own size — over `grow.frames`
 * (owner, 2026-12-07: the combo break's, 2 px off him to a ball).
 */
export function grownStyle(style: AuraStyle, grow: { from: number; frames: number }, frame: number): AuraStyle {
  const most = style.big?.contour?.ball?.full ?? sizeOf(style);
  const size = Math.round(grow.from + (most - grow.from) * Math.min(1, Math.max(0, frame) / Math.max(1, grow.frames)));
  return resized(style, size - sizeOf(style));
}

/**
 * `style` as far as it goes from the start: its ball whole, reaching `reach`
 * of the way to his farthest px — as the combo break's old ball did (owner, 2026-12-07:
 * with the px off him of its outline as well it was too big) — else as it is.
 */
export function wholeStyle(style: AuraStyle, reach = 1): AuraStyle {
  const contour = style.big?.contour;
  if (!contour?.ball) return style;
  return { ...style, big: { ...style.big!, contour: { ...contour, size: 1, ball: { from: 0, full: 0, reach } } } };
}

/** The phase showing `frame` frames on. */
export const auraPhase = (style: AuraStyle, frame: number): number => Math.floor(Math.max(0, frame) / Math.max(1, style.every)) % Math.max(1, style.phases);

/** The aura's px round a drawing `w` by `h` whose drawn px `drawn` says, in phase `phase`. */
export function auraOf(drawn: (x: number, y: number) => boolean, w: number, h: number, style: AuraStyle, phase: number): AuraPx[] {
  const L = style.colours.length;
  const big = style.big;
  // a ball round him reaches out past his corners: half his length more
  const pad = (big?.contour?.ball ? Math.ceil(Math.max(w, h) / 2) : 0) + (style.border ? Math.ceil(style.border.width + style.border.round) + 2 : big ? Math.ceil(big.spread + Math.max(big.flames.tall * 1.5 * (1 + big.flames.rise), big.candle ? big.candle.tall * 1.4 + big.candle.width + big.candle.sway : 0, big.fuzz ? big.fuzz.out + big.fuzz.reach : 0, big.contour ? big.contour.size * (1 + big.contour.lift + Math.max(big.contour.flames.tall * 1.2 + big.contour.flames.width + big.contour.flames.every, big.contour.spikes ? big.contour.spikes.tall + big.contour.spikes.width : 0)) : 0, big.column ? 80 + big.column.crown + big.column.teeth + (big.column.tears ? big.column.tears.tall * 1.4 + big.column.tears.width : 0) : 0)) + 2 : L + style.licks.high + 1);
  // the drawing in a frame with room round it for the aura
  const W = w + 2 * pad, H = h + 2 * pad;
  const body = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (drawn(x, y)) body[(y + pad) * W + x + pad] = 1;
  const colours = style.swap && phase % 2 === 1 ? [...style.colours].reverse() : style.colours;
  if (style.border) return borderOf(body, W, H, pad, style.border);
  if (big) return bigAuraOf(body, W, H, pad, big, colours, phase, style.seed, style.phases);
  const shape = style.smooth > 0 ? grown(grown(body, W, H, style.smooth, 1), W, H, style.smooth, 0) : body;
  const out = new Map<number, string>();
  const put = (x: number, y: number, colour: string) => {
    if (x >= 0 && y >= 0 && x < W && y < H && !body[y * W + x]) out.set(y * W + x, colour);
  };
  // the outline: each px out of his shape by how far it is, round; his shape's closed notches its first colour
  const far = distanceTo(shape, W, H);
  for (let i = 0; i < W * H; i++) {
    if (body[i]) continue;
    if (shape[i]) put(i % W, Math.floor(i / W), colours[0]);
    else {
      const ring = Math.round(far[i]);
      if (ring >= 1 && ring <= L) put(i % W, Math.floor(i / W), colours[ring - 1]);
    }
  }
  // the licks: from the outline's outer px, more where it faces up, rising straight up and thinning to their tip
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (out.get(i) !== colours[L - 1] || out.has(i - W)) continue;
      // which way his shape lies from here: the lick rises away from it
      let ny = 0;
      for (const [dx, dy] of NEAR) if (shape[(y + dy) * W + x + dx]) ny += dy;
      const facesUp = ny > 0 ? 1 : ny === 0 ? 0.4 : 0;
      const chance = style.licks.density * (1 - style.licks.up + style.licks.up * facesUp);
      if (roll(x, y, style.seed * 31 + phase) >= chance) continue;
      const tall = Math.round(style.licks.low + (style.licks.high - style.licks.low) * roll(y, x, style.seed * 17 + phase));
      for (let k = 1; k <= tall; k++) put(x, y - k, k < tall * 0.5 && L > 1 ? colours[L - 2] : colours[L - 1]);
    }
  }
  return [...out].map(([i, colour]) => ({ x: (i % W) - pad, y: Math.floor(i / W) - pad, colour }));
}

/** Whether a px of `frame` on a painted `sheet` is part of his shape for the aura: drawn, and not of a colour the style leaves out. */
export function shapeOf(sheet: Rgba, frame: { x: number; y: number }, style: AuraStyle): (x: number, y: number) => boolean {
  const left = new Set((style.ignore ?? []).map((c) => parseInt(c.slice(1), 16)));
  return (x, y) => {
    const at = ((frame.y + y) * sheet.width + frame.x + x) * 4;
    const d = sheet.data;
    return d[at + 3] > 0 && !left.has((d[at] << 16) | (d[at + 1] << 8) | d[at + 2]);
  };
}

/** The middles a big aura goes out from, in px of the drawing (`centresOf`), each with whether it sends flames up only (`lowCentres`): none for a small one. */
export function auraCentres(drawn: (x: number, y: number) => boolean, w: number, h: number, style: AuraStyle): { at: [number, number]; upOnly: boolean; added: boolean }[] {
  if (!style.big) return [];
  const body = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (drawn(x, y)) body[y * w + x] = 1;
  const shape = style.big.round > 0 ? grown(grown(body, w, h, style.big.round, 1), w, h, style.big.round, 0) : body;
  const middles = middlesOf(shape, w, style.big);
  const up = lowCentres(shape, w, middles.map(({ at }) => at), style.big);
  return middles.map(({ at, added }, i) => ({ at, added, upOnly: up[i] }));
}
