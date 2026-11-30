import { describe, expect, it } from "vitest";
import { afterDefence, damageScale, hitstunScale, scaledDamage, scaledHitstun } from "./scaling";

describe("defence", () => {
  it("takes its per cent off the blow, so a light blow loses as much of itself as a heavy one", () => {
    expect(afterDefence(10, 10)).toBe(9);
    expect(afterDefence(50, 10)).toBe(45);
  });

  it("takes nothing at none, and never more than the whole", () => {
    expect(afterDefence(27, 0)).toBe(27);
    expect(afterDefence(27, 150)).toBe(0);
  });
});

describe("combo scaling", () => {
  it("gives the opener all of itself", () => {
    expect(damageScale(0)).toBe(1);
    expect(scaledDamage(14, 0)).toBe(14);
  });

  it("takes a little more off every blow after it", () => {
    expect(scaledDamage(100, 1)).toBe(94);
    expect(scaledDamage(100, 2)).toBe(88);
    expect(scaledDamage(100, 3)).toBe(82);
  });

  it("stops falling at the floor, however long the combo runs", () => {
    expect(damageScale(11)).toBeCloseTo(0.35);
    expect(damageScale(15)).toBeCloseTo(0.35);
    expect(damageScale(100)).toBeCloseTo(0.35);
  });

  it("keeps a blow paid for in ki at a floor of its own, so spending at a combo's end pays", () => {
    expect(damageScale(3, true)).toBeCloseTo(damageScale(3));
    expect(damageScale(100, true)).toBeCloseTo(0.6);
    expect(scaledDamage(30, 100, true)).toBe(18);
  });

  it("never lets a blow that costs something cost nothing", () => {
    // A free blow still stops and still holds the victim, so it would extend a
    // combo at no price at all.
    expect(scaledDamage(1, 50)).toBe(1);
  });

  it("leaves a blow authored as free alone", () => {
    expect(scaledDamage(0, 0)).toBe(0);
    expect(scaledDamage(0, 9)).toBe(0);
  });

  it("holds the opener for all of its hitstun", () => {
    expect(hitstunScale(0)).toBe(1);
    expect(scaledHitstun(17, 0)).toBe(17);
  });

  it("holds every blow after it a little less", () => {
    expect(scaledHitstun(50, 1)).toBe(47);
    expect(scaledHitstun(50, 2)).toBe(44);
    expect(scaledHitstun(50, 3)).toBe(41);
  });

  it("stops falling far higher than damage does, so a reaction stays visible", () => {
    expect(hitstunScale(10)).toBeCloseTo(0.5);
    expect(hitstunScale(100)).toBeCloseTo(0.5);
    // Three or four frames is what the damage floor would have left of an 18
    // frame reaction — a flicker rather than a pose.
    expect(scaledHitstun(18, 100)).toBe(9);
  });

  it("leaves a blow authored to hold nothing alone", () => {
    expect(scaledHitstun(0, 0)).toBe(0);
    expect(scaledHitstun(0, 9)).toBe(0);
  });

  it("ends the jab's link into itself instead of letting it run forever", () => {
    // Measured 2026-08-16: the jab recovers 9 frames after it lands and needs 5
    // frames of advantage to reach with the next one — four of start-up plus the
    // frame it connects on.
    const advantage = (hits: number) => scaledHitstun(17, hits) - 9;
    expect(advantage(0)).toBeGreaterThanOrEqual(5);
    expect(advantage(3)).toBeGreaterThanOrEqual(5);
    // The fifth jab arrives too late: the defender is standing before it lands
    // (the curve is gentler since 2026-11-29, so it takes one more).
    expect(advantage(4)).toBeLessThan(5);
  });

  it("makes a long combo worth visibly less than a short one", () => {
    // The measured combo from a recording — uppercut into the medium string —
    // which took 78 of 100 health before any of this existed.
    const blows = [14, 7, 8, 9, 14, 12, 14];
    const before = blows.reduce((t, d) => t + d, 0);
    const after = blows.reduce((t, d, i) => t + scaledDamage(d, i), 0);
    expect(before).toBe(78);
    // gentler since 2026-11-29, so a long combo still pays — but visibly less
    expect(after).toBeLessThan(before * 0.85);
  });
});
