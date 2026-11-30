import { describe, expect, it } from "vitest";
import { approachSpeed, rushing, rushStep } from "./approach";

// Side Slash's: a 32nd of the way to 8 px short of the opponent
const SIDE_SLASH = { at: 28, short: 8, over: 32 };

describe("approachSpeed", () => {
  it("takes a share of the way to a point short of the opponent, in whole px", () => {
    // 136 px away: 128 to go, 4 a frame
    expect(approachSpeed(SIDE_SLASH, 136)).toBe(4);
    // 100 px away: 92 to go, 2.875 a frame, kept as 2
    expect(approachSpeed(SIDE_SLASH, 100)).toBe(2);
  });

  it("does not move closer than a whole px a frame allows", () => {
    expect(approachSpeed(SIDE_SLASH, 39)).toBe(0);
  });

  it("measures the distance the same on either side", () => {
    expect(approachSpeed(SIDE_SLASH, -136)).toBe(4);
  });

  it("backs off, rounded toward zero, when already inside the point", () => {
    expect(approachSpeed({ at: 0, short: 40, over: 4 }, 30)).toBe(-2);
  });
});

describe("rushStep", () => {
  const METEOR = { from: 48, speed: 16, stop: 40 };

  it("moves at its speed toward the opponent while he is farther than the stop", () => {
    expect(rushStep(METEOR, 100)).toEqual({ dx: 16, arrived: false });
    expect(rushStep(METEOR, -100)).toEqual({ dx: -16, arrived: false });
  });

  it("sets down exactly the stop short of him, from either side", () => {
    // 34 to the right: back off to 40 short
    expect(rushStep(METEOR, 34)).toEqual({ dx: -6, arrived: true });
    expect(rushStep(METEOR, -34)).toEqual({ dx: 6, arrived: true });
  });

  it("stops at 40 from the left but only under 40 from the right, as the original does", () => {
    expect(rushStep(METEOR, 40).arrived).toBe(true);
    expect(rushStep(METEOR, -40).arrived).toBe(false);
  });
});

describe("rushing", () => {
  it("runs from its frame, and up to its until when it has one", () => {
    const dash = { from: 1, speed: 4, stop: 48, until: 41 };
    expect([0, 1, 40, 41].map((f) => rushing(dash, f))).toEqual([false, true, true, false]);
    expect(rushing({ from: 1, speed: 4, stop: 48 }, 500)).toBe(true);
  });

  it("leaves one already closer than `stop` where he is, when it keeps him closer: no step back", () => {
    const dash = { from: 0, speed: 8, stop: 85, keepsCloser: true };
    expect(rushStep(dash, 60)).toEqual({ dx: 0, arrived: true });
    expect(rushStep(dash, -60)).toEqual({ dx: 0, arrived: true });
    // and one not keeping him closer is set down at `stop`, as Saiyan Meteor's
    expect(rushStep({ ...dash, keepsCloser: undefined }, 60).dx).toBe(-25);
  });
});
