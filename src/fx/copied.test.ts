import { describe, expect, it } from "vitest";
import { outerRing } from "./copied";

/** A 24 by 24 drawing: a ring 2 px thick of colour 1 (shaded with 9 on its inner side), radius 10, round him (5), his hair (5) reaching the ring. */
function drawing() {
  const w = 24, h = 24;
  const data = new Uint8Array(w * h * 4);
  const put = (x: number, y: number, c: number) => data.set([c, 0, 0, 255], (y * w + x) * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - 12, y + 0.5 - 12);
      if (d <= 10 && d > 9) put(x, y, 1);
      else if (d <= 9 && d > 8) put(x, y, 9);
      else if (Math.abs(x - 12) < 2 && Math.abs(y - 12) < 5) put(x, y, 5);
    }
  }
  for (let y = 4; y < 8; y++) put(12, y, 5);
  return { width: w, height: h, data };
}

describe("outerRing", () => {
  it("keeps the outermost band — the ring, shaded in any colours — and not him", () => {
    const kept = outerRing(drawing(), 2);
    expect(new Set(kept.map((p) => p.index))).toEqual(new Set([1, 9]));
    for (const p of kept) expect(Math.hypot(p.x + 0.5, p.y + 0.5)).toBeGreaterThan(8);
  });

  it("places them from the drawing's middle", () => {
    expect(outerRing(drawing(), 2)).toContainEqual({ x: -10, y: 0, index: 1 });
  });

  it("is nothing for nothing drawn", () => {
    expect(outerRing({ width: 2, height: 2, data: new Uint8Array(16) }, 2)).toEqual([]);
  });
});
