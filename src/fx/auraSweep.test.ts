import { describe, expect, it } from "vitest";
import { sweepOf, sweepRows } from "./auraSweep";

describe("sweepRows", () => {
  const sweep = { every: 10, tall: 4, alpha: 1 };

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
    expect(sweepOf({ tall: 9 })).toEqual({ every: 40, tall: 9, alpha: 0.7 });
    expect(sweepOf(undefined)).toBeUndefined();
  });
});
