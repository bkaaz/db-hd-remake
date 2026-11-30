import { describe, expect, it } from "vitest";
import { Fatigue, FATIGUE_FULL, FATIGUE_TUNING } from "./fatigue";
import { RUSH_DAMAGE } from "./rushSlots";

const T = FATIGUE_TUNING;

describe("fatigue", () => {
  it("fills by the damage taken, a whole rush's worth adding perRush, and stays full until it is emptied", () => {
    const f = new Fatigue();
    f.hit(RUSH_DAMAGE);
    expect(f.fraction).toBeCloseTo(T.perRush / FATIGUE_FULL);
    // split over blows of any size, the same damage adds the same
    const g = new Fatigue();
    for (let i = 0; i < 5; i++) g.hit(RUSH_DAMAGE / 5);
    expect(g.fraction).toBeCloseTo(f.fraction);
    while (!f.full) f.hit(RUSH_DAMAGE);
    f.hit(RUSH_DAMAGE);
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
