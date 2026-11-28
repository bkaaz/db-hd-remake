import { describe, expect, it } from "vitest";
import { Fatigue, FATIGUE_FULL, PER_HIT } from "./fatigue";

describe("fatigue", () => {
  it("is full by the fiftieth hit, and stays full until it is emptied", () => {
    const f = new Fatigue();
    for (let i = 1; i < FATIGUE_FULL / PER_HIT; i++) f.hit();
    expect([f.fraction, f.full]).toEqual([1 - PER_HIT / FATIGUE_FULL, false]);
    f.hit();
    expect(f.full).toBe(true);
    f.hit();
    expect(f.fraction).toBe(1);
    f.reset();
    expect([f.fraction, f.full]).toEqual([0, false]);
  });

  it("takes points of its own beside a hit's, never past full", () => {
    const f = new Fatigue();
    f.add(25);
    expect(f.fraction).toBe(25 / FATIGUE_FULL);
    for (let i = 0; i < (FATIGUE_FULL - 25) / PER_HIT - 1; i++) f.hit();
    expect(f.full).toBe(false);
    f.add(15);
    expect([f.full, f.fraction]).toEqual([true, 1]);
  });
});
