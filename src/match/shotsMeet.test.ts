import { describe, expect, it } from "vitest";
import { afterStep, bracedStep, movedStep, wentThrough, GRIND_EVERY, Grinding, KI_A_POINT, pusher, strengthOf, wornDamage } from "./shotsMeet";

describe("strengthOf", () => {
  it("is the damage in points of 16, at least 1: a ki blast 1, the large one 2, a Kamehameha's levels 3, 4, 5", () => {
    expect([18, 32, 40, 60, 80].map(strengthOf)).toEqual([1, 2, 3, 4, 5]);
    expect(strengthOf(5)).toBe(1);
  });

  it("is none for a shot that deals no damage", () => {
    expect(strengthOf(0)).toBe(0);
  });
});

describe("wornDamage", () => {
  it("is the damage for what is left of the strength: a Kamehameha of 5 worn to 3", () => {
    expect(wornDamage(80, 3, 5)).toBe(48);
  });

  it("is the whole damage while nothing is worn", () => {
    expect(wornDamage(80, 5, 5)).toBe(80);
  });
});

describe("afterStep", () => {
  it("takes a point off each of two unequal", () => {
    expect(afterStep(5, 3)).toEqual([4, 2]);
  });

  it("leaves nothing of two as strong: they burst at once", () => {
    expect(afterStep(4, 4)).toEqual([0, 0]);
  });

  it("takes a shot whole against one that eats shots, which loses nothing, either way round", () => {
    expect(afterStep(Infinity, 5)).toEqual([Infinity, 0]);
    expect(afterStep(1, Infinity)).toEqual([0, Infinity]);
  });
});

describe("bracedStep", () => {
  it("takes a point off the shot for KI_A_POINT of his ki", () => {
    expect(bracedStep(10, 5)).toEqual({ ki: 10 - KI_A_POINT, left: 4 });
  });

  it("is nothing once he cannot pay: the shot lands for what is left", () => {
    expect(bracedStep(KI_A_POINT - 1, 3)).toBeNull();
  });
});

describe("movedStep", () => {
  it("grinds a weaker shot as a brace does: a point for KI_A_POINT, the move going on", () => {
    expect(movedStep(10, 3, 5)).toEqual({ ki: 10 - KI_A_POINT, left: 2, stops: false });
  });

  it("ends a shot as strong as the move at once, for the same KI_A_POINT, and stops the move", () => {
    expect(movedStep(10, 5, 5)).toEqual({ ki: 10 - KI_A_POINT, left: 0, stops: true });
  });

  it("is nothing once he cannot pay: the shot lands", () => {
    expect(movedStep(KI_A_POINT - 1, 5, 5)).toBeNull();
  });
});

describe("wentThrough", () => {
  it("is a body ahead of the shot one frame and behind it the next", () => {
    expect(wentThrough(12, -6)).toBe(true);
  });

  it("is nothing for a body still ahead, already behind, or not seen before", () => {
    expect([wentThrough(12, 4), wentThrough(-3, -9), wentThrough(undefined, -9)]).toEqual([false, false, false]);
  });
});

describe("pusher (which goes on)", () => {
  it("is the one with more strength left; two as strong stand", () => {
    expect([pusher(4, 2), pusher(1, 3), pusher(2, 2)]).toEqual([1, -1, 0]);
  });
});

describe("Grinding", () => {
  const a = { n: "a" };
  const b = { n: "b" };

  it("takes a point on the frame they touch, then every few frames while they do", () => {
    const g = new Grinding<object>();
    const due = Array.from({ length: 2 * GRIND_EVERY + 1 }, () => g.step([[a, b]]).length);
    expect(due.flatMap((n, f) => (n > 0 ? [f] : []))).toEqual([0, GRIND_EVERY, 2 * GRIND_EVERY]);
  });

  it("knows a pair named the other way round as the same pair", () => {
    const g = new Grinding<object>();
    g.step([[a, b]]);
    expect(g.step([[b, a]])).toEqual([]);
  });

  it("goes on where it was for a pair apart a frame: a ball's pulsing box takes no point early", () => {
    const g = new Grinding<object>();
    g.step([[a, b]]);
    g.step([]);
    expect(g.step([[a, b]])).toEqual([]);
    for (let f = 3; f < GRIND_EVERY; f++) g.step([[a, b]]);
    expect(g.step([[a, b]])).toEqual([[a, b]]);
  });

  it("holds a pair apart less than a step as grinding, a whole step apart no longer: a beam's head between its strikes", () => {
    const g = new Grinding<object>();
    g.step([[a, b]]);
    g.step([]);
    expect(g.grindingNow()).toEqual([[a, b]]);
    for (let f = 1; f < GRIND_EVERY; f++) g.step([]);
    expect(g.grindingNow()).toEqual([]);
  });

  it("starts afresh for a pair apart a whole step: its next touch takes a point at once", () => {
    const g = new Grinding<object>();
    g.step([[a, b]]);
    for (let f = 0; f < GRIND_EVERY; f++) g.step([]);
    expect(g.step([[a, b]])).toEqual([[a, b]]);
  });

  it("grinds a ball thrown on where the one held left off: no point taken twice", () => {
    const thrown = { n: "thrown" };
    const g = new Grinding<object>();
    g.step([[a, b]]);
    g.handOver(b, thrown);
    expect(g.step([[a, thrown]])).toEqual([]);
    const again = new Grinding<object>();
    again.step([[b, a]]);
    again.handOver(b, thrown);
    expect(again.step([[thrown, a]])).toEqual([]);
  });
});
