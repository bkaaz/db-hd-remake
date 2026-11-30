import { describe, expect, it } from "vitest";
import { clashing, RANGE } from "./dashClash";

describe("clashing", () => {
  it("is two dashes closer than RANGE, never one alone", () => {
    expect(clashing({ x: 0, clashes: true }, { x: RANGE - 1, clashes: true }, 1)).toBe(true);
    expect(clashing({ x: 0, clashes: true }, { x: RANGE, clashes: true }, 1)).toBe(false);
    expect(clashing({ x: 0, clashes: true }, { x: 10, clashes: false }, 1)).toBe(false);
    // world px over sprite px
    expect(clashing({ x: 0, clashes: true }, { x: (RANGE - 1) * 2, clashes: true }, 2)).toBe(true);
  });
});
