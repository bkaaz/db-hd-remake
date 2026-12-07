/**
 * A drawing's shape as a mask of its px (1 drawn, 0 not), and what is done to
 * one: how far each px is from it, and grown or shrunk by a round brush —
 * closed, grown then shrunk, it rounds over notches narrower than the brush.
 * Shared by our drawings (`rom/derived.ts`) and the aura drawn round them
 * (`fx/aura.ts`). Distances are worked out once for the whole mask
 * (Felzenszwalb–Huttenlocher), not searched for round each px: a big aura's
 * brush of 30 px made the Aura lab lag (owner, 2026-12-07). Pure.
 */

const FAR = 1e12;

/** One row or column's squared distances to its nearest 0 of `f`, in place (`f` holds 0 there, FAR elsewhere). */
function line(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Each px's distance, in px between centres, to the nearest px of `mask` that is `to`; Infinity where there is none. */
export function distanceTo(mask: Uint8Array, w: number, h: number, to: 0 | 1 = 1): Float64Array {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1);
  const v = new Int32Array(n);
  const grid = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) grid[i] = mask[i] === to ? 0 : FAR;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    line(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    line(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x] >= FAR / 2 ? Infinity : Math.sqrt(d[x]);
  }
  return grid;
}

/** `mask` grown (`to` 1) or shrunk (`to` 0) by a round brush of `r` px: each px within `r` of a `to` px becomes one; past the drawing's edge counts as 0. */
export function grown(mask: Uint8Array, w: number, h: number, r: number, to: 0 | 1): Uint8Array {
  // shrinking, the drawing's edge is empty: framed in a px of 0 so it counts
  if (to === 0) {
    const W = w + 2, H = h + 2;
    const framed = new Uint8Array(W * H);
    for (let y = 0; y < h; y++) framed.set(mask.subarray(y * w, (y + 1) * w), (y + 1) * W + 1);
    const near = distanceTo(framed, W, H, 0);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = mask[y * w + x] && near[(y + 1) * W + x + 1] > r ? 1 : 0;
    return out;
  }
  const near = distanceTo(mask, w, h, 1);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = near[i] <= r ? 1 : 0;
  return out;
}

/** `field` with every hole in it filled: what its outside cannot reach. */
export function holesFilled(field: Uint8Array, W: number, H: number): Uint8Array {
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
