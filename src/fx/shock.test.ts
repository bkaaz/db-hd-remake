import { describe, expect, it } from "vitest";
import { arcsOf, outOfGaps, ringPiecesPx } from "./shockPieces";
import { ballAt, ballLast, ballPixels, holeAt, rimAt, ringFrames, ringPixels, shaded, whiteness, type ShockLook } from "./shock";

/** A look of the test's own: the file's is tuned in the FX lab, and a test must not follow it. */
const look: ShockLook = { ball: { grow: 30, from: 1, frames: 16, alpha: 0.6, flicker: 1, hold: 8, spread: 10, fade: 5 }, body: { alpha: 1 }, colour: "#ffffff", rim: { width: 2, alpha: 1, shade: -0.3 } };
const radius = (frame: number, released: number | null = null) => ballAt(look, frame, 50, 80, released)?.radius;

describe("ballAt", () => {
  it("starts fitted round him and swells evenly to the reach", () => {
    expect(radius(0)).toBe(50);
    for (let f = 1; f < 16; f++) expect(radius(f)! - radius(f - 1)!).toBeCloseTo(2);
    expect(radius(15)).toBe(80);
  });

  it("holds its size a while once grown, flickering as Cell's Energy Field, all of it showing", () => {
    expect([radius(16), radius(17), radius(18), radius(19), radius(23)]).toEqual([80, 79, 80, 79, 79]);
    expect(ballAt(look, 23, 50, 80, null)!.shown).toBe(1);
  });

  it("then spreads out and fades, never shrinking, and is gone", () => {
    const fading = [24, 25, 26, 27, 28].map((f) => ballAt(look, f, 50, 80, null)!);
    for (let k = 1; k < fading.length; k++) {
      expect(fading[k].radius).toBeGreaterThan(fading[k - 1].radius);
      expect(fading[k].shown).toBeLessThan(fading[k - 1].shown);
    }
    expect(fading[1].radius).toBeGreaterThan(80);
    expect(radius(ballLast(look) - 1)).toBeDefined();
    expect(radius(ballLast(look))).toBeUndefined();
  });

  it("starts at `from` of the size fitted round him, out of sight behind him", () => {
    const small = { ...look, ball: { ...look.ball, from: 0.2 } };
    expect(ballAt(small, 0, 50, 80, null)!.radius).toBe(10);
    expect(ballAt(small, 15, 50, 80, null)!.radius).toBe(80);
  });

  it("goes as soon as he leaves his charge, grown or not", () => {
    expect(ballAt(look, 11, 50, 80, 10)!.shown).toBeLessThan(1);
    expect(radius(11, 10)).toBeGreaterThan(radius(10, 10)!);
    expect(radius(10, 10)).toBeLessThan(80);
    expect(radius(-1)).toBeUndefined();
  });
});

describe("whiteness", () => {
  it("starts white and fades back to his colours over the frames he holds his charge", () => {
    expect(whiteness(look, 0, 32)).toBe(1);
    for (let f = 1; f < 32; f++) expect(whiteness(look, f, 32)).toBeLessThan(whiteness(look, f - 1, 32));
    expect(whiteness(look, 32, 32)).toBe(0);
    expect(whiteness(look, -1, 32)).toBe(0);
  });
});

describe("shaded", () => {
  it("takes a colour towards black below 0 and towards white above, none at 0", () => {
    expect(shaded("#f8e058", 0)).toBe("#f8e058");
    expect(shaded("#808080", -0.5)).toBe("#404040");
    expect(shaded("#808080", 0.5)).toBe("#c0c0c0");
    expect(shaded("#123456", -1)).toBe("#000000");
  });
});

describe("rimAt", () => {
  it("is thick while the ball grows and holds, one px as it goes, its colour the same all through", () => {
    const l = { ...look, colour: "#f8e058", rim: { width: 2, alpha: 1, shade: 1 } };
    expect(rimAt(l, 1)).toEqual({ width: 2, colour: "#ffffff" });
    expect(rimAt(l, 0.5)).toEqual({ width: 1, colour: "#ffffff" });
  });
});

describe("ringPixels", () => {
  it("is whole px within `width` inside the circle's edge, all round", () => {
    const ring = ringPixels(10, 2);
    for (const [x, y] of ring) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(10);
      expect(Math.hypot(x, y)).toBeGreaterThan(8);
    }
    for (const at of [[10, 0], [-10, 0], [0, 10], [0, -10]]) expect(ring).toContainEqual(at);
    expect(ringPixels(10, 1).length).toBeLessThan(ring.length);
  });
});

describe("ringFrames", () => {
  it("is the first ring alone without echoes", () => {
    expect(ringFrames(look, 7)).toEqual([7]);
  });

  it("sends each echo `apart` frames after the one before, once it is out", () => {
    const echoed = { ...look, echo: { count: 2, apart: 4 } };
    expect(ringFrames(echoed, 3)).toEqual([3]);
    expect(ringFrames(echoed, 5)).toEqual([5, 1]);
    expect(ringFrames(echoed, 10)).toEqual([10, 6, 2]);
  });
});

describe("holeAt", () => {
  const holed = { ...look, ball: { ...look.ball, hole: 5 } };

  it("opens `hole` frames after the ball, growing as it grew", () => {
    expect(holeAt(holed, 4, 50, 80, null)).toBe(0);
    for (const f of [5, 9, 14]) expect(holeAt(holed, f, 50, 80, null)).toBe(ballAt(holed, f - 5, 50, 80, null)!.radius);
    expect(holeAt(holed, 9, 50, 80, null)).toBeLessThan(ballAt(holed, 9, 50, 80, null)!.radius);
  });

  it("catches the ball up once it holds its size, and is all of it once that ball is gone", () => {
    expect(holeAt(holed, 21, 50, 80, null)).toBe(80);
    expect(holeAt(holed, ballLast(holed) + 5, 50, 80, null)).toBe(Infinity);
  });

  it("is none without `hole`", () => {
    expect(holeAt(look, 20, 50, 80, null)).toBe(0);
  });
});

describe("ballPixels", () => {
  const px = { ...look, ball: { ...look.ball, hole: 3 }, pixel: { step: 2, dither: true } };

  it("is the ring round the hole in whole px", () => {
    const ring = ballPixels(px, 8, 50, 80, null);
    const outer = ballAt(px, 8, 50, 80, null)!.radius, hole = holeAt(px, 8, 50, 80, null);
    expect(ring.length).toBeGreaterThan(0);
    for (const [x, y] of ring) {
      expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(outer);
      expect(Math.hypot(x, y)).toBeGreaterThan(hole);
    }
  });

  it("changes size every `step` frames only", () => {
    expect(ballPixels(px, 5, 50, 80, null)).toEqual(ballPixels(px, 4, 50, 80, null));
    expect(ballPixels(px, 6, 50, 80, null)).not.toEqual(ballPixels(px, 5, 50, 80, null));
  });

  it("fades by dropping px, not by going see-through", () => {
    const full = ballPixels({ ...px, ball: { ...px.ball, hole: 0 } }, 24, 50, 80, null);
    const fading = ballPixels({ ...px, ball: { ...px.ball, hole: 0 } }, 26, 50, 80, null);
    expect(fading.length).toBeGreaterThan(0);
    expect(fading.length).toBeLessThan(full.length);
  });
});

describe("outOfGaps", () => {
  const look = { gaps: { top: 25, bottom: 30 } } as unknown as ShockLook;

  it("leaves its ring out over his head and under his feet, and draws it at his sides", () => {
    expect(outOfGaps(look, 0, -10)).toBe(false);
    expect(outOfGaps(look, 3, -10)).toBe(false);
    expect(outOfGaps(look, 0, 10)).toBe(false);
    expect(outOfGaps(look, 10, 0)).toBe(true);
    expect(outOfGaps(look, -10, -10)).toBe(true);
  });

  it("draws all of it with no gaps", () => {
    expect(outOfGaps({} as ShockLook, 0, -10)).toBe(true);
  });
});

describe("ring pieces", () => {
  const pieces = { count: 5, gaps: 0.3, taper: 20, seed: 3 };
  const look = { pieces } as unknown as ShockLook;
  const at = (deg: number, r: number): string => `${Math.round(r * Math.sin((deg * Math.PI) / 180))},${Math.round(-r * Math.cos((deg * Math.PI) / 180))}`;

  it("are arcs of rolled lengths, together 1 − gaps of the round", () => {
    const arcs = arcsOf(pieces);
    expect(arcs).toHaveLength(5);
    expect(arcs.reduce((s, a) => s + (a.to - a.from), 0)).toBeCloseTo(360 * 0.7);
    expect(new Set(arcs.map((a) => Math.round(a.to - a.from))).size).toBeGreaterThan(1);
  });

  it("keep the whole thickness inside an arc, thin out toward its end, none between", () => {
    const { from, to } = arcsOf(pieces)[0];
    const px = new Set(ringPiecesPx(look, 20, 6, ringPixels).map(([x, y]) => `${x},${y}`));
    expect(px.has(at((from + to) / 2, 15.5))).toBe(true);
    // 12 degrees from its end, 0.6 of its thickness left: the outside kept, not the deep px
    expect(px.has(at(from + 12, 15.5))).toBe(false);
    expect(px.has(at(from + 12, 19.5))).toBe(true);
    // well past its end, in the gap before it
    expect(px.has(at(from - 6, 18))).toBe(false);
  });

  it("lay extra arcs nearer him or farther off than the ring", () => {
    const extra = { ...pieces, extra: { count: 6, apart: 10 } };
    const offs = arcsOf(extra).slice(5).map((a) => a.off);
    expect(offs).toHaveLength(6);
    expect(offs.every((o) => Math.abs(o) >= 3.5 && Math.abs(o) <= 10)).toBe(true);
    const radii = ringPiecesPx({ pieces: extra } as unknown as ShockLook, 20, 2, ringPixels).map(([x, y]) => Math.hypot(x, y));
    expect(Math.max(...radii)).toBeGreaterThan(22);
    expect(Math.min(...radii)).toBeLessThan(17);
  });
});
