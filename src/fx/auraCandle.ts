/**
 * The candle aura: from each middle of him a small flame shaped as a tear —
 * round below, drawn to a point above — and all of them run together, with
 * the field close round him, into one flame pointing up, as a candle's
 * (owner, 2026-12-07). From one phase to the next each flame is taller or
 * shorter and its tip sways. A mode of the big aura (`auraBig.ts`): its
 * middles, spread and rim are the big aura's. Pure: the px it adds.
 */

/**
 * A candle's flames: how wide below (px of radius), how tall above that, how
 * fast they draw to a point (1 straight, more a slimmer tip), how far a tip
 * sways, px; and `whole`, one big tear round all of him the small ones rise
 * out of, as wide as that share of him (0: none).
 */
export interface Candle {
  width: number;
  tall: number;
  curve: number;
  sway: number;
  whole?: number;
}

/** A repeatable roll in [0, 1) from whole numbers. */
function roll(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** Whether `dx`, `dy` from a tear's middle (dy up) is in a tear `r` wide and `tall` above, its tip `lean` px aside. */
export function inTear(dx: number, dy: number, r: number, tall: number, curve: number, lean: number): boolean {
  if (dy <= 0) return dx * dx + dy * dy <= r * r;
  if (dy >= tall) return false;
  const t = dy / tall;
  // drawn to a point, its middle swaying towards the tip's lean
  return Math.abs(dx - lean * t) <= r * Math.pow(1 - t, curve);
}

/** Each middle's tear set into `field` (`W` by `H`), and the whole one round his `shape`, in phase `phase`. */
export function candleInto(field: Uint8Array, shape: Uint8Array, W: number, H: number, middles: [number, number][], candle: Candle, phase: number, seed: number): void {
  const tears: { at: [number, number]; r: number; tall: number; lean: number }[] = middles.map((at, c) => ({
    at,
    r: candle.width,
    tall: candle.tall * (0.6 + 0.8 * roll(c, phase, seed)),
    lean: candle.sway * (2 * roll(phase, c, seed + 13) - 1),
  }));
  if ((candle.whole ?? 0) > 0) {
    let left = W, right = 0, top = H, bottom = 0;
    for (let i = 0; i < W * H; i++) if (shape[i]) [left, right, top, bottom] = [Math.min(left, i % W), Math.max(right, i % W + 1), Math.min(top, Math.floor(i / W)), Math.max(bottom, Math.floor(i / W) + 1)];
    // its round foot about his hips, its tip as far above his head as the small ones reach
    const r = ((right - left) / 2) * candle.whole!;
    const my = bottom - r;
    tears.push({ at: [(left + right) / 2, my], r, tall: my - top + candle.tall, lean: candle.sway * (2 * roll(phase, 99, seed + 13) - 1) });
  }
  tears.forEach(({ at, r, tall, lean }) => tearInto(field, W, H, at, r, tall, candle.curve, lean));
}

/** A tear set into `field` (`W` by `H`), its round foot's middle at `at`. */
export function tearInto(field: Uint8Array, W: number, H: number, [mx, my]: [number, number], r: number, tall: number, curve: number, lean: number): void {
  for (let y = Math.floor(my - tall - 1); y <= my + r + 1; y++) {
    for (let x = Math.floor(mx - r - Math.abs(lean) - 1); x <= mx + r + Math.abs(lean) + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      if (inTear(x + 0.5 - mx, my - (y + 0.5), r, tall, curve, lean)) field[y * W + x] = 1;
    }
  }
}
