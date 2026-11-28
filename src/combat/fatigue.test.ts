import { describe, expect, it } from "vitest";
import { Fatigue, FATIGUE_FULL, FATIGUE_TUNING } from "./fatigue";

const T = FATIGUE_TUNING;

describe("fatigue", () => {
  it("is full by the fiftieth hit, and stays full until it is emptied", () => {
    const f = new Fatigue();
    for (let i = 1; i < FATIGUE_FULL / T.perHit; i++) f.hit();
    expect([f.fraction, f.full]).toEqual([1 - T.perHit / FATIGUE_FULL, false]);
    f.hit();
    expect(f.full).toBe(true);
    f.hit();
    expect(f.fraction).toBe(1);
    f.reset();
    expect([f.fraction, f.full]).toEqual([0, false]);
  });

  it("takes half a hit for a blow blocked, and points of its own for a counter, never past full", () => {
    const f = new Fatigue();
    f.block();
    expect(f.fraction).toBe(T.perBlock / FATIGUE_FULL);
    f.add(200);
    expect([f.full, f.fraction]).toEqual([true, 1]);
  });

  it("wears off only after its quiet, a point a second, and the quiet starts again with each blow", () => {
    const f = new Fatigue();
    f.add(10);
    for (let i = 0; i < T.quiet * 60; i++) f.rest();
    expect(f.fraction).toBe(10 / FATIGUE_FULL);
    for (let i = 0; i < 60; i++) f.rest();
    expect(f.fraction).toBeCloseTo(9 / FATIGUE_FULL);
    f.block();
    f.rest();
    expect(f.fraction).toBeCloseTo((9 + T.perBlock) / FATIGUE_FULL);
  });

  it("never wears off a full gauge: it waits for its hit", () => {
    const f = new Fatigue();
    f.add(FATIGUE_FULL);
    for (let i = 0; i < 60 * 60; i++) f.rest();
    expect(f.full).toBe(true);
  });
});
