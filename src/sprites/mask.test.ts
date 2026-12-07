import { describe, expect, it } from "vitest";
import { distanceTo, grown } from "./mask";

/** A repeatable mask, `w` by `h`, about a third of it drawn. */
function mask(w: number, h: number, seed: number): Uint8Array {
  const m = new Uint8Array(w * h);
  let s = seed;
  for (let i = 0; i < w * h; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    m[i] = s % 3 === 0 ? 1 : 0;
  }
  return m;
}

/** The same, searched for round each px: what the mask's distances must agree with. */
function slowDistance(m: Uint8Array, w: number, h: number, x: number, y: number, to: number): number {
  let d = Infinity;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (m[yy * w + xx] === to) d = Math.min(d, Math.hypot(xx - x, yy - y));
  return d;
}

describe("distanceTo", () => {
  it("is each px's distance to the nearest drawn px, as a search finds it", () => {
    for (const seed of [1, 2, 3]) {
      const w = 17, h = 13, m = mask(w, h, seed);
      const d = distanceTo(m, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(d[y * w + x]).toBeCloseTo(slowDistance(m, w, h, x, y, 1), 6);
    }
  });

  it("is Infinity with nothing drawn", () => {
    expect([...distanceTo(new Uint8Array(4), 2, 2)]).toEqual([Infinity, Infinity, Infinity, Infinity]);
  });
});

describe("grown", () => {
  it("grows by a round brush: every px within `r` of a drawn one", () => {
    const w = 15, h = 11, m = mask(w, h, 7);
    const g = grown(m, w, h, 2.5, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(g[y * w + x]).toBe(slowDistance(m, w, h, x, y, 1) <= 2.5 ? 1 : 0);
  });

  it("shrinks by it, the drawing's edge counting as empty", () => {
    const w = 9, h = 9, m = new Uint8Array(w * h).fill(1);
    m[4 * w + 4] = 0;
    const s = grown(m, w, h, 1.5, 0);
    expect(s[0]).toBe(0);
    expect(s[4 * w + 5]).toBe(0);
    expect(s[2 * w + 2]).toBe(1);
  });
});
