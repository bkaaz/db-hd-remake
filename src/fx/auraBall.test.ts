import { describe, expect, it } from "vitest";
import { grownStyle, sizeOf, wholeStyle, type AuraStyle } from "./aura";
import { ballShare, spreadOut } from "./auraBall";
import { contourField } from "./auraContour";

describe("ballShare", () => {
  it("is his outline up to `from`, a ball from `full`, and between them on the way", () => {
    const ball = { from: 3, full: 13 };
    expect([1, 3, 8, 13, 20].map((s) => ballShare(ball, s))).toEqual([0, 0, 0.5, 1, 1]);
    expect(ballShare(undefined, 20)).toBe(0);
  });
});

// a tall thin body: 4 wide, 30 tall, in the middle of a frame 100 by 100
const W = 100, H = 100, m = new Uint8Array(W * H);
for (let y = 35; y < 65; y++) for (let x = 48; x < 52; x++) m[y * W + x] = 1;

describe("contour toward a ball", () => {
  const field = (size: number) => contourField(m, W, H, { size, lift: 0, round: 0, flames: { tall: 0, width: 0, every: 50, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, ball: { from: 3, full: 10 } }, [[50, 50]], 0, 1, 1);
  const at = (f: Uint8Array, x: number, y: number) => f[y * W + x];

  it("keeps to his outline close by him", () => {
    const f = field(3);
    expect(at(f, 50, 33)).toBe(1);
    expect(at(f, 40, 50)).toBe(0);
  });

  it("is only a ball round all of him at `full`: `from` past his farthest px, as far at his side as over his head", () => {
    const f = field(10);
    // his corner is 15.1 px from his middle
    expect(at(f, 50 - 17, 50)).toBe(1);
    expect(at(f, 50, 50 - 17)).toBe(1);
    expect(at(f, 50 - 20, 50)).toBe(0);
    expect(at(f, 50, 50 - 20)).toBe(0);
  });

  it("fills out toward it between, rather than standing farther off him", () => {
    const count = (f: Uint8Array) => f.reduce((n, v) => n + v, 0);
    expect(count(field(6))).toBeGreaterThan(count(field(3)));
    expect(count(field(6))).toBeLessThan(count(field(10)));
    // over his head no farther than the ball
    expect(at(field(6), 50, 50 - 20)).toBe(0);
  });

  it("its spikes die back: a ball is only a ball", () => {
    const spiky = (size: number, tall: number) => contourField(m, W, H, { size, lift: 0, round: 0, flames: { tall: 0, width: 0, every: 50, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, ball: { from: 3, full: 10 }, spikes: { tall, width: 0.5, every: 1, up: 0.4, vary: 0 } }, [[50, 50]], 0, 1, 1);
    expect([...spiky(10, 3)].join("")).toEqual([...spiky(10, 0)].join(""));
    expect([...spiky(3, 3)].join("")).not.toEqual([...spiky(3, 0)].join(""));
  });
});

describe("grownStyle", () => {
  const style = { colours: ["#ffffff"], smooth: 0, licks: { density: 0, low: 0, high: 0, up: 0 }, phases: 1, every: 1, swap: false, seed: 1, big: { spread: 0, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, contour: { size: 3, lift: 0, round: 0, flames: { tall: 0, width: 0, every: 1, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, ball: { from: 3, full: 15 } } } } as AuraStyle;
  const grow = { from: 2, frames: 26 };

  it("grows from `from` px off him to its whole ball over its frames, and stays there", () => {
    expect([0, 13, 26, 40].map((f) => sizeOf(grownStyle(style, grow, f)))).toEqual([2, 9, 15, 15]);
  });

  it("leaves the style it grows from as it was", () => {
    grownStyle(style, grow, 26);
    expect(sizeOf(style)).toBe(3);
  });
});

describe("wholeStyle", () => {
  it("is a ball reaching just his farthest px, as the old ball did; a style with no ball as it is", () => {
    const style = { colours: ["#ffffff"], smooth: 0, licks: { density: 0, low: 0, high: 0, up: 0 }, phases: 1, every: 1, swap: false, seed: 1, big: { spread: 0, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, contour: { size: 3, lift: 0, round: 0, flames: { tall: 0, width: 0, every: 50, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, ball: { from: 3, full: 15 } } } } as AuraStyle;
    const f = contourField(m, W, H, wholeStyle(style).big!.contour!, [[50, 50]], 0, 1, 1);
    // his corner is 15.1 px from his middle: the ball 1 px past it, as far at his side as over his head
    expect(f[50 * W + 50 - 15]).toBe(1);
    expect(f[(50 - 15) * W + 50]).toBe(1);
    expect(f[50 * W + 50 - 18]).toBe(0);
    expect(f[(50 - 18) * W + 50]).toBe(0);
    // the ring's start, 0.85 of the way: 12.8 px and 1 more
    const ring = contourField(m, W, H, wholeStyle(style, 0.85).big!.contour!, [[50, 50]], 0, 1, 1);
    expect(ring[50 * W + 50 - 13]).toBe(1);
    expect(ring[50 * W + 50 - 15]).toBe(0);
    const plain = { ...style, big: { ...style.big!, contour: { ...style.big!.contour!, ball: undefined } } };
    expect(wholeStyle(plain)).toBe(plain);
  });
});

describe("spreadOut", () => {
  const out = { at: 24, frames: 8, spread: 14 };

  it("is nothing before `at`, then wider and fainter frame by frame, gone after its frames", () => {
    expect(spreadOut(out, 23)).toBeNull();
    expect(spreadOut(out, 24)).toEqual({ by: 14 / 8, left: 7 / 8 });
    expect(spreadOut(out, 27)).toEqual({ by: 7, left: 0.5 });
    expect(spreadOut(out, 31)).toEqual({ by: 14, left: 0 });
    expect(spreadOut(undefined, 40)).toBeNull();
  });
});
