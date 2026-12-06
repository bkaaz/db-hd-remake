import { describe, expect, it } from "vitest";
import { ballAt, shockLast, whiteness, type ShockLook } from "./shock";

/** A look of the test's own: the file's is tuned in the FX lab, and a test must not follow it. */
const look: ShockLook = { ball: { grow: 30, frames: 16, alpha: 0.8 }, body: { frames: 12, alpha: 1 }, colour: "#ffffff" };

describe("ballAt", () => {
  it("starts fitted round him and swells evenly to the reach, no further", () => {
    const radii = Array.from({ length: 16 }, (_, f) => ballAt(look, f, 50, 80)!.radius);
    expect(radii[0]).toBe(50);
    for (let f = 1; f < 16; f++) expect(radii[f] - radii[f - 1]).toBeCloseTo(2);
    expect(radii[15]).toBe(80);
  });

  it("fades as it grows, and is gone once at the reach", () => {
    expect(ballAt(look, 0, 50, 80)!.alpha).toBe(0.8);
    for (let f = 1; f < 16; f++) expect(ballAt(look, f, 50, 80)!.alpha).toBeLessThan(ballAt(look, f - 1, 50, 80)!.alpha);
    expect(ballAt(look, 16, 50, 80)).toBeNull();
    expect(ballAt(look, -1, 50, 80)).toBeNull();
  });
});

describe("whiteness", () => {
  it("starts white and fades back to his colours over its frames", () => {
    expect(whiteness(look, 0)).toBe(1);
    for (let f = 1; f < 12; f++) expect(whiteness(look, f)).toBeLessThan(whiteness(look, f - 1));
    expect(whiteness(look, 12)).toBe(0);
    expect(whiteness(look, -1)).toBe(0);
  });

  it("is over with whichever of the two lasts longer", () => {
    expect(shockLast(look)).toBe(16);
    expect(shockLast({ ...look, body: { frames: 20, alpha: 1 } })).toBe(20);
  });
});
