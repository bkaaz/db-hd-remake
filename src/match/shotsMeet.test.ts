import { describe, expect, it } from "vitest";
import { GRIND_EVERY, Grinding, strengthOf, wornDamage } from "./shotsMeet";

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

  it("starts afresh for a pair that came apart: its next touch takes a point at once", () => {
    const g = new Grinding<object>();
    g.step([[a, b]]);
    g.step([]);
    expect(g.step([[a, b]])).toEqual([[a, b]]);
  });
});
