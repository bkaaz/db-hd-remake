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
}

import { distanceTo } from "../sprites/mask";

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
  return field;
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

/** Whether px `x`, `y` inside the column is in one of its streaks, in phase `phase`. */
export function inStreak(column: Column, x: number, y: number, phase: number, seed: number): boolean {
  if (roll(x, phase, seed + 17) >= column.streaks) return false;
  const len = Math.max(1, column.streakLen);
  const offset = Math.floor(roll(x, 5, seed) * len);
  return roll(x, Math.floor((y + offset) / len) + 1000 * phase, seed + 29) < 0.65;
}
