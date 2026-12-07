/**
 * A drawing's shape as a mask of its px (1 drawn, 0 not), and what is done to
 * one: grown or shrunk by a round brush — closed, grown then shrunk, it
 * rounds over notches narrower than the brush. Shared by our drawings
 * (`rom/derived.ts`) and the aura drawn round them (`fx/aura.ts`). Pure.
 */

export /** `mask` grown (`to` 1) or shrunk (`to` 0) by a round brush of `r` px. */
function grown(mask: Uint8Array, w: number, h: number, r: number, to: 0 | 1): Uint8Array {
  const out = mask.slice();
  const R = Math.ceil(r);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === to) continue;
      search: for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (Math.hypot(dx, dy) > r) continue;
          const xx = x + dx, yy = y + dy;
          const v = xx >= 0 && yy >= 0 && xx < w && yy < h ? mask[yy * w + xx] : 0;
          if (v === to) {
            out[y * w + x] = to;
            break search;
          }
        }
      }
    }
  }
  return out;
}
