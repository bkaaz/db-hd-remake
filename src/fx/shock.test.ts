import { describe, expect, it } from "vitest";
import { ballAt, shrinkLast, whiteness, type ShockLook } from "./shock";

/** A look of the test's own: the file's is tuned in the FX lab, and a test must not follow it. */
const look: ShockLook = { ball: { grow: 30, frames: 16, alpha: 0.6, flicker: 1, shrink: 4 }, body: { alpha: 1 }, colour: "#ffffff" };
const radius = (frame: number, released: number | null = null) => ballAt(look, frame, 50, 80, released)?.radius;

describe("ballAt", () => {
  it("starts fitted round him and swells evenly to the reach", () => {
    expect(radius(0)).toBe(50);
    for (let f = 1; f < 16; f++) expect(radius(f)! - radius(f - 1)!).toBeCloseTo(2);
    expect(radius(15)).toBe(80);
  });

  it("is held there while he is in his charge, flickering as Cell's Energy Field, its brightness kept", () => {
    expect([radius(40), radius(41), radius(42), radius(43)]).toEqual([80, 79, 80, 79]);
    expect(ballAt(look, 100, 50, 80, null)!.alpha).toBe(0.6);
  });

  it("shrinks away once he leaves it, and is gone", () => {
    expect(radius(40, 40)).toBeLessThan(80);
    expect(radius(41, 40)).toBeLessThan(radius(40, 40)!);
    expect(radius(40 + shrinkLast(look), 40)).toBeUndefined();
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
