/**
 * The column aura, after Goku's own ki charge in the cartridge (owner,
 * 2026-12-07): one column behind him, as wide as his widest below it — his
 * fists — rising far above his head to a crown of spikes, closing in to his
 * feet; its sides toothed like a saw, each tooth pointing up, and fine
 * streaks running up inside it. A mode of the big aura (`auraBig.ts`): its
 * spread and rim are the big aura's. Pure.
 */

/**
 * How much narrower it grows each px up from his widest (`rise`, px a side:
 * the less, the higher it reaches before its tip) and each px down
 * (`fall`, more, so it closes in to his feet); its sides' teeth `teeth` px deep every `period` px; its crown's
 * spikes `crown` px tall at most, `spikes` of them; streaks inside it in the
 * rim's colour (or `colours[2]`), a share `streaks` of its columns, broken
 * every `streakLen` px. His legs — the lowest `legs` share of him — do not
 * widen it, so it closes in a V above them, and are only outlined, `hug` px.
 */
export interface Column {
  rise: number;
  fall: number;
  teeth: number;
  period: number;
  crown: number;
  spikes: number;
  streaks: number;
  streakLen: number;
  legs?: number;
  hug?: number;
  /** Flames as the candle's tears (owner, 2026-12-07) up from its sides every `every` px and across its top, taller the higher: in place of its teeth and crown where those are 0. */
  tears?: Candle & { every: number };
}

import { distanceTo } from "../sprites/mask";
import { tearInto, type Candle } from "./auraCandle";

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** Each row's leftmost and rightmost px of `shape`; [Infinity, -Infinity] where it has none. */
function rowsOf(shape: Uint8Array, W: number, H: number): [number, number][] {
  const rows: [number, number][] = [];
  for (let y = 0; y < H; y++) {
    let l = Infinity, r = -Infinity;
    for (let x = 0; x < W; x++) if (shape[y * W + x]) [l, r] = [Math.min(l, x), Math.max(r, x)];
    rows.push([l, r]);
  }
  return rows;
}

/** His lowest row of px, and the row above which his legs — the lowest `column.legs` share of him — begin. */
export function legsOf(shape: Uint8Array, W: number, H: number, column: Column): { feet: number; knees: number } {
  const rows = rowsOf(shape, W, H);
  let feet = H - 1, head = 0;
  while (feet > 0 && rows[feet][0] > rows[feet][1]) feet--;
  while (head < feet && rows[head][0] > rows[head][1]) head++;
  return { feet, knees: feet - (feet - head) * (column.legs ?? 0) };
}

/**
 * Each row's span of the column round `shape` (`W` by `H`), `spread` px out:
 * each row of it narrowed by `rise` a px it is below, `fall` a px above —
 * none past his feet nor from his legs (`legs`, of all of him where `shape`
 * is one middle's share); [Infinity, -Infinity] where none.
 */
export function columnSpans(shape: Uint8Array, W: number, H: number, column: Column, spread: number, legs = legsOf(shape, W, H, column)): [number, number][] {
  const rows = rowsOf(shape, W, H);
  return rows.map((_, y) => {
    let l = Infinity, r = -Infinity;
    if (y > legs.feet) return [l, r];
    for (let k = 0; k < H; k++) {
      if (rows[k][0] > rows[k][1] || k > legs.knees) continue;
      const lose = (k > y ? column.rise : column.fall) * Math.abs(k - y);
      [l, r] = [Math.min(l, rows[k][0] - spread + lose), Math.max(r, rows[k][1] + spread - lose)];
    }
    return l > r ? [Infinity, -Infinity] : [l, r];
  });
}

/**
 * The aura round `shape` in phase `phase`: a column for each middle, from its
 * share of him — the px nearer it than any other — each with its teeth and
 * its crown, all one; and all of him outlined `hug` px.
 */
export function columnField(shape: Uint8Array, W: number, H: number, column: Column, spread: number, middles: [number, number][], phase: number, seed: number): Uint8Array {
  const field = new Uint8Array(W * H);
  if ((column.hug ?? 0) > 0) {
    const far = distanceTo(shape, W, H);
    for (let i = 0; i < W * H; i++) if (far[i] <= column.hug!) field[i] = 1;
  }
  const legs = legsOf(shape, W, H, column);
  const shares = middles.map(() => new Uint8Array(W * H));
  for (let i = 0; i < W * H; i++) {
    if (!shape[i]) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    let c = 0;
    for (let j = 1; j < middles.length; j++) if ((x - middles[j][0]) ** 2 + (y - middles[j][1]) ** 2 < (x - middles[c][0]) ** 2 + (y - middles[c][1]) ** 2) c = j;
    shares[c][i] = 1;
  }
  shares.forEach((share, c) => drawColumn(field, W, columnSpans(share, W, H, column, spread, legs), column, phase, seed + 101 * c));
  return filled(field, W, H);
}

/** `field` with every hole in it filled — what its outside cannot reach — where a flame met its column's side and left a speck between. */
function filled(field: Uint8Array, W: number, H: number): Uint8Array {
  const outside = new Uint8Array(W * H);
  const queue: number[] = [];
  const reach = (i: number) => {
    if (!field[i] && !outside[i]) [outside[i]] = [1, queue.push(i)];
  };
  for (let x = 0; x < W; x++) [reach(x), reach((H - 1) * W + x)];
  for (let y = 0; y < H; y++) [reach(y * W), reach(y * W + W - 1)];
  while (queue.length) {
    const i = queue.pop()!;
    const [x, y] = [i % W, Math.floor(i / W)];
    if (x > 0) reach(i - 1);
    if (x < W - 1) reach(i + 1);
    if (y > 0) reach(i - W);
    if (y < H - 1) reach(i + W);
  }
  return outside.map((o) => (o ? 0 : 1));
}

/** One column of `spans` set into `field`: its sides toothed, a crown on it. */
function drawColumn(field: Uint8Array, W: number, spans: [number, number][], column: Column, phase: number, seed: number): void {
  // the teeth move up a little each phase
  const shift = column.period * roll(phase, 1, seed);
  spans.forEach(([l, r], y) => {
    if (l > r) return;
    // a tooth grows out going up and snaps back in: it points up
    const tooth = (side: number) => column.teeth * (((((shift + side * 0.5 * column.period - y) % column.period) + column.period) % column.period) / column.period);
    const [tl, tr] = [tooth(0), tooth(1)];
    for (let x = Math.max(0, Math.floor(l - tl)); x <= Math.min(W - 1, Math.ceil(r + tr)); x++) field[y * W + x] = 1;
  });
  if (column.tears) tearsOn(field, W, spans, column.tears, phase, seed);
  // the crown: spikes up from the highest row half as wide as its widest — on its tip they would be one needle
  const widest = Math.max(0, ...spans.map(([l, r]) => (l <= r ? r - l : 0)));
  const top = spans.findIndex(([l, r]) => l <= r && r - l >= widest / 2);
  if (top < 0 || column.spikes < 1 || widest <= 0) return;
  const [l, r] = spans[top];
  const each = (r - l) / column.spikes;
  for (let x = Math.max(0, Math.floor(l)); x <= Math.min(W - 1, Math.ceil(r)); x++) {
    const s = Math.min(column.spikes - 1, Math.floor((x - l) / each));
    const t = (x - l) / each - s;
    // taller in the middle of the crown, a spike's own height rolled each phase
    const middle = 1 - Math.abs((x - l) / (r - l) - 0.5);
    const tall = column.crown * middle * (0.4 + 0.6 * roll(s, phase, seed + 3)) * (1 - Math.abs(2 * t - 1));
    for (let y = top - 1; y >= Math.max(0, top - tall); y--) field[y * W + x] = 1;
  }
}

/** The candle's tears on a column of `spans`: at its sides every `tears.every` px down and across its top row, each its height and sway rolled each phase, taller the higher up it. */
function tearsOn(field: Uint8Array, W: number, spans: [number, number][], tears: Candle & { every: number }, phase: number, seed: number): void {
  const H = field.length / W;
  const rows = spans.map(([l, r], y) => ({ l, r, y })).filter(({ l, r }) => l <= r);
  if (rows.length === 0) return;
  const [top, bottom] = [rows[0].y, rows[rows.length - 1].y];
  const every = Math.max(1, tears.every);
  const roots: [number, number][] = [];
  for (const { l, r, y } of rows) if ((y - top) % every === 0) roots.push([l, y], [r + 1, y]);
  for (let x = rows[0].l + every / 2; x < rows[0].r; x += every) roots.push([x, top]);
  roots.forEach((at, k) => {
    const high = 1 - (at[1] - top) / Math.max(1, bottom - top);
    const tall = tears.tall * (0.3 + 0.7 * high) * (0.6 + 0.8 * roll(k, phase, seed + 41));
    const lean = tears.sway * (2 * roll(phase, k, seed + 43) - 1);
    tearInto(field, W, H, at, tears.width * (0.7 + 0.3 * roll(k, 7, seed)), tall, tears.curve, lean);
  });
}

/** Whether px `x`, `y` inside the column is in one of its streaks, in phase `phase`. */
export function inStreak(column: Column, x: number, y: number, phase: number, seed: number): boolean {
  if (roll(x, phase, seed + 17) >= column.streaks) return false;
  const len = Math.max(1, column.streakLen);
  const offset = Math.floor(roll(x, 5, seed) * len);
  return roll(x, Math.floor((y + offset) / len) + 1000 * phase, seed + 29) < 0.65;
}
