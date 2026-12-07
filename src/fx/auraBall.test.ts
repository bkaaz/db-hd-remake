import { describe, expect, it } from "vitest";
import { ballShare } from "./auraBall";
import { contourField } from "./auraContour";

describe("ballShare", () => {
  it("is his outline up to `from`, a ball from `full`, and between them on the way", () => {
    const ball = { from: 3, full: 13 };
    expect([1, 3, 8, 13, 20].map((s) => ballShare(ball, s))).toEqual([0, 0, 0.5, 1, 1]);
    expect(ballShare(undefined, 20)).toBe(0);
  });
});

describe("contour toward a ball", () => {
  // a tall thin body: 4 wide, 30 tall, in the middle of a frame 100 by 100
  const W = 100, H = 100, m = new Uint8Array(W * H);
  for (let y = 35; y < 65; y++) for (let x = 48; x < 52; x++) m[y * W + x] = 1;
  const field = (size: number) => contourField(m, W, H, { size, lift: 0, round: 0, flames: { tall: 0, width: 0, every: 50, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, ball: { from: 3, full: 10 } }, [[50, 50]], 0, 1, 1);
  const at = (f: Uint8Array, x: number, y: number) => f[y * W + x];

  it("keeps to his outline close by him", () => {
    const f = field(3);
    expect(at(f, 50, 33)).toBe(1);
    expect(at(f, 40, 50)).toBe(0);
  });

  it("is a ball round all of him far off: as far out at his side as over his head", () => {
    const f = field(10);
    // the ball reaches his corner (15.1 px from his middle) and 10 more
    expect(at(f, 50 - 24, 50)).toBe(1);
    expect(at(f, 50, 50 - 24)).toBe(1);
    expect(at(f, 50 - 27, 50)).toBe(0);
    expect(at(f, 50, 50 - 27)).toBe(0);
  });
});
