import { describe, expect, it } from "vitest";
import { RINGS_LAST, ringsAt } from "./rings";

describe("ringsAt", () => {
  it("runs one ring out to the reach and no further, thinning and fading", () => {
    const radii = Array.from({ length: RINGS_LAST }, (_, f) => ringsAt(f, 70)[0]?.radius ?? 0);
    const first = Array.from({ length: 14 }, (_, f) => ringsAt(f, 70)[0]);
    for (let f = 1; f < first.length; f++) {
      expect(first[f].radius).toBeGreaterThan(first[f - 1].radius);
      expect(first[f].width).toBeLessThan(first[f - 1].width);
      expect(first[f].alpha).toBeLessThan(first[f - 1].alpha);
    }
    expect(Math.max(...radii)).toBeLessThanOrEqual(70);
    expect(Math.max(...radii)).toBeGreaterThan(65);
  });

  it("sends more than one, one after another, and none once the last is gone", () => {
    expect(ringsAt(0, 70)).toHaveLength(1);
    expect(ringsAt(7, 70).length).toBeGreaterThan(1);
    expect(ringsAt(RINGS_LAST, 70)).toEqual([]);
    expect(ringsAt(RINGS_LAST - 1, 70)).toHaveLength(1);
    expect(ringsAt(-1, 70)).toEqual([]);
  });
});
