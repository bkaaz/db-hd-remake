/**
 * An effect drawn in another fighter's drawings, copied out of them for a
 * test (owner, 2026-12-06): the ring Vegeta's charge start draws round him
 * (drawings 25, 26), shown round whoever bursts. The ring is the outermost
 * thing drawn: the px within `band` of the farthest from the drawing's
 * middle. Not his colours (it is shaded in colours his clothes use too) nor
 * a piece apart from him (his hair touches it). Pure: px of an indexed
 * drawing.
 */

import type { Rgba } from "../sprites/png";

/** A px kept: where it is, from the drawing's middle, and its palette index. */
export interface CopiedPx {
  x: number;
  y: number;
  index: number;
}

/** The px of `image` within `band` px of its farthest drawn px from its middle, from that middle. */
export function outerRing(image: Rgba, band: number): CopiedPx[] {
  const { width: w, height: h, data } = image;
  const cx = w / 2, cy = h / 2;
  const drawn: [number, number, number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3]) drawn.push([x, y, data[i], Math.hypot(x + 0.5 - cx, y + 0.5 - cy)]);
    }
  }
  const far = Math.max(0, ...drawn.map((p) => p[3]));
  return drawn.filter((p) => p[3] > far - band).map(([x, y, index]) => ({ x: x - Math.floor(cx), y: y - Math.floor(cy), index }));
}
