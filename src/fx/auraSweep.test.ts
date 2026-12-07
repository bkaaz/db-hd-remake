import { describe, expect, it } from "vitest";
import { flashAlpha, sweepLights, sweepOf, sweepRows } from "./auraSweep";

describe("sweepRows", () => {
  const sweep = { every: 10, tall: 4, soft: 0, alpha: 1 };

  it("comes in under his feet and goes up through him", () => {
    expect(sweepRows(sweep, 0, 36)).toEqual([36, 36]);
    expect(sweepRows(sweep, 1, 36)).toEqual([32, 36]);
    expect(sweepRows(sweep, 5, 36)).toEqual([16, 20]);
  });

  it("goes out over his head, and comes round again", () => {
    expect(sweepRows(sweep, 9, 36)[0]).toBe(0);
    expect(sweepRows(sweep, 10, 36)).toEqual(sweepRows(sweep, 0, 36));
  });
});

describe("sweepOf", () => {
  it("fills in what a style's sweep leaves out, and gives none without one", () => {
    expect(sweepOf({ tall: 9 })).toEqual({ every: 40, tall: 9, soft: 3, alpha: 0.7 });
    expect(sweepOf(undefined)).toBeUndefined();
  });
});

describe("sweepLights", () => {
  // halfway up a drawing 40 tall: 4 whole rows, 3 thinning out each side
  const sweep = { every: 10, tall: 4, soft: 3, alpha: 1 };
  const row = (y: number) => Array.from({ length: 16 }, (_, x) => sweepLights(sweep, 5, 40, x, y)).filter(Boolean).length;
  const whole = Array.from({ length: 40 }, (_, y) => y).filter((y) => row(y) === 16);

  it("lights every px of its whole rows", () => {
    expect(whole).toHaveLength(4);
  });

  it("lights fewer and fewer px the farther its soft rows are from them, none past them", () => {
    const [first, last] = [whole[0], whole[whole.length - 1]];
    const above = [1, 2, 3, 4].map((d) => row(first - d));
    const below = [1, 2, 3, 4].map((d) => row(last + d));
    for (const side of [above, below]) {
      expect(side[0]).toBeGreaterThan(side[1]);
      expect(side[1]).toBeGreaterThan(side[2]);
      expect(side[2]).toBeGreaterThan(0);
      expect(side[3]).toBe(0);
    }
  });
});

describe("flashAlpha", () => {
  it("is white for its frames at the start of each round, and clear between", () => {
    const flash = { every: 10, frames: 2, alpha: 0.4 };
    expect([0, 1, 2, 9, 10, 11, 12].map((f) => flashAlpha(flash, f))).toEqual([0.4, 0.4, 0, 0, 0.4, 0.4, 0]);
  });

  it("is never on without a flash", () => {
    expect(flashAlpha(undefined, 0)).toBe(0);
  });
});
