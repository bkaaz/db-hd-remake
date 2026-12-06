import { describe, expect, it } from "vitest";
import type { StateDef } from "../entity/states";
import { ballHeldFor, blastCircle, BURST_BUFFER, BURST_COST, BurstAsk, burstChord, holds, mayBurst, nearestEdge, shoveToClear } from "./burst";
import { PUSH_FRICTION } from "./knockback";

const hands = { blastPressed: false, boostPressed: false, blastHeld: false, boostHeld: false, aimed: false };

describe("burstChord", () => {
  const kiOnRb = { ...hands, blastPressed: true, blastHeld: true, boostHeld: true };
  const rbOnKi = { ...hands, boostPressed: true, boostHeld: true, blastHeld: true };
  const both = { ...hands, blastPressed: true, boostPressed: true, blastHeld: true, boostHeld: true };

  it("is Ki pressed with RB held, or the two at once, reeling or not", () => {
    for (const reeling of [false, true]) {
      expect(burstChord(kiOnRb, reeling)).toBe(true);
      expect(burstChord(both, reeling)).toBe(true);
    }
  });

  it("on his feet, is not RB boosting a charge held, nor a direction + Ki", () => {
    expect(burstChord(rbOnKi, false)).toBe(false);
    expect(burstChord({ ...kiOnRb, aimed: true }, false)).toBe(false);
  });

  it("reeling, breaks in any order and any direction", () => {
    expect(burstChord(rbOnKi, true)).toBe(true);
    expect(burstChord({ ...kiOnRb, aimed: true }, true)).toBe(true);
  });

  it("is neither alone, nor both held with nothing pressed", () => {
    expect(burstChord({ ...hands, blastPressed: true, blastHeld: true }, true)).toBe(false);
    expect(burstChord({ ...hands, boostPressed: true, boostHeld: true }, true)).toBe(false);
    expect(burstChord({ ...hands, blastHeld: true, boostHeld: true }, true)).toBe(false);
  });
});

describe("BurstAsk", () => {
  const chord = { ...hands, blastPressed: true, blastHeld: true, boostHeld: true };

  it("keeps the press through a hit pause, and a few frames after it", () => {
    const ask = new BurstAsk();
    ask.read(chord, true, true);
    for (let f = 0; f < 30; f++) ask.read(hands, true, true);
    expect(ask.asked).toBe(true);
    for (let f = 0; f < BURST_BUFFER - 1; f++) ask.read(hands, true, false);
    expect(ask.asked).toBe(true);
    ask.read(hands, true, false);
    expect(ask.asked).toBe(false);
  });

  it("is spent once taken", () => {
    const ask = new BurstAsk();
    ask.read(chord, false, false);
    ask.clear();
    expect(ask.asked).toBe(false);
  });
});

describe("mayBurst", () => {
  const free = { ki: BURST_COST, panting: false, foeHolds: false, countered: false };
  const idle: StateDef = { anim: "a" };

  it("comes on his feet, guarding, reeling, juggled", () => {
    expect(mayBurst(idle, free)).toBe(true);
    expect(mayBurst({ anim: "a", guarding: true }, free)).toBe(true);
    expect(mayBurst({ anim: "a", rank: 2 }, free)).toBe(true);
    expect(mayBurst({ anim: "a", rank: 3, airborne: true }, free)).toBe(true);
  });

  it("not from the floor, nor gone, nor in his own blow", () => {
    expect(mayBurst({ anim: "a", rank: 4, invulnerable: true }, free)).toBe(false);
    expect(mayBurst({ anim: "a", rank: 3, invulnerable: true }, free)).toBe(false);
    expect(mayBurst({ anim: "a", hidden: true }, free)).toBe(false);
    expect(mayBurst({ anim: "a", damage: 10, type: "flinch" }, free)).toBe(false);
  });

  it("comes from his blow once a counter met it: the counter's strike is coming", () => {
    expect(mayBurst({ anim: "a", damage: 10, type: "flinch" }, { ...free, countered: true })).toBe(true);
  });

  it("not without the ki, nor panting, nor held in a throw or an ultimate", () => {
    expect(mayBurst(idle, { ...free, ki: BURST_COST - 1 })).toBe(false);
    expect(mayBurst(idle, { ...free, panting: true })).toBe(false);
    expect(mayBurst(idle, { ...free, foeHolds: true })).toBe(false);
  });
});

describe("holds", () => {
  it("is a throw, a seize, or an ultimate", () => {
    expect(holds({ anim: "a", grab: {} as StateDef["grab"] }, false)).toBe(true);
    expect(holds({ anim: "a", seize: {} as StateDef["seize"] }, false)).toBe(true);
    expect(holds({ anim: "a", damage: 10 }, true)).toBe(true);
    expect(holds({ anim: "a", damage: 10 }, false)).toBe(false);
  });
});

describe("nearestEdge", () => {
  it("is how far the nearest box is, either side, and nothing inside one", () => {
    const boxes = [{ x: 30, w: 20 }, { x: 40, w: 30 }];
    expect(nearestEdge(0, boxes)).toBe(30);
    expect(nearestEdge(100, boxes)).toBe(30);
    expect(nearestEdge(45, boxes)).toBe(0);
    expect(nearestEdge(0, [])).toBe(Infinity);
  });
});

describe("shoveToClear", () => {
  /** How far a shove of `v` carries in `frames`, friction taken each frame. */
  const run = (v: number, frames: number) => {
    let x = 0;
    for (let f = 0; f < frames && v > 0; f++, v -= PUSH_FRICTION) x += v;
    return x;
  };

  it("carries him the gap within the frames, and no slower one does", () => {
    for (const [gap, frames] of [[40, 15], [10, 15], [60, 8]]) {
      const v = shoveToClear(gap, frames);
      expect(run(v, frames)).toBeGreaterThanOrEqual(gap);
      expect(run(v - PUSH_FRICTION, frames)).toBeLessThan(gap);
    }
  });

  it("is nothing where he is out of reach already", () => {
    expect(shoveToClear(0, 15)).toBe(0);
    expect(shoveToClear(-5, 15)).toBe(0);
  });
});

describe("blastCircle", () => {
  it("is centred on the drawing, the whole of it inside, and reaches `grow` further", () => {
    // 60 wide, 80 tall, his feet at 30, 80 of it: corners 50 px from its middle
    expect(blastCircle({ w: 60, h: 80, anchor: [30, 80] }, 0)).toEqual({ dx: 0, dy: -40, start: 50, reach: 50 });
    expect(blastCircle({ w: 60, h: 80, anchor: [36, 75] }, 10)).toEqual({ dx: -6, dy: -35, start: 50, reach: 60 });
  });
});

describe("ballHeldFor", () => {
  it("adds the frames of each state holding the ball, one into the next, and stops at one that does not", () => {
    const states: Record<string, StateDef> = {
      blast: { anim: "a", burstBall: true, transitions: [{ when: "frames:8", to: "end" }] },
      end: { anim: "a", burstBall: true, transitions: [{ when: "landed", to: "x" }, { when: "frames:24", to: "settle" }] },
      settle: { anim: "a", transitions: [{ when: "frames:7", to: "idle" }] },
    };
    expect(ballHeldFor(states, "blast")).toBe(32);
    expect(ballHeldFor(states, "end")).toBe(24);
    expect(ballHeldFor(states, "settle")).toBe(0);
  });
});
