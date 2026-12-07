import { describe, expect, it } from "vitest";
import type { StateDef } from "../entity/states";
import { ballHeldFor, blastAhead, blastCircle, BURST_BUFFER, roundOf, BURST_COST, BurstAsk, burstChord, holds, mayBurst, nearestEdge, shoveToClear } from "./burst";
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

describe("roundOf", () => {
  /** A sheet `w` by `h`, drawn where `on` says. */
  const sheet = (w: number, h: number, on: (x: number, y: number) => boolean) => {
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) data[(y * w + x) * 4 + 3] = 255;
    return { width: w, height: h, data };
  };

  it("is centred on what is drawn, not the drawing's empty edges, its farthest px inside", () => {
    // a 2 by 4 body in a 10 by 10 drawing, its feet at 5, 9
    const s = sheet(10, 10, (x, y) => x >= 4 && x < 6 && y >= 5 && y < 9);
    const r = roundOf(s, { x: 0, y: 0, w: 10, h: 10, anchor: [5, 9] })!;
    expect([r.dx, r.dy]).toEqual([0, -2]);
    expect(r.radius).toBeCloseTo(Math.hypot(1, 2));
  });

  it("reaches the head and the feet of a tall body", () => {
    const s = sheet(4, 20, (x, y) => x === 1 && (y === 0 || y === 19 || y === 10));
    expect(roundOf(s, { x: 0, y: 0, w: 4, h: 20, anchor: [1, 20] })!.radius).toBeCloseTo(Math.hypot(0.5, 10));
  });

  it("is nothing for a frame with nothing drawn", () => {
    expect(roundOf(sheet(3, 3, () => false), { x: 0, y: 0, w: 3, h: 3, anchor: [0, 0] })).toBeNull();
  });
});

describe("blastCircle", () => {
  it("starts at the round and reaches `grow` further", () => {
    expect(blastCircle({ dx: -6, dy: -45, radius: 50 }, 10)).toEqual({ dx: -6, dy: -45, start: 50, reach: 60 });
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

describe("blastAhead", () => {
  const states: Record<string, StateDef> = {
    curl: { anim: "a", transitions: [{ when: "frames:8", to: "blast" }] },
    blast: { anim: "b", blast: { from: 0, to: 5 }, transitions: [{ when: "frames:8", to: "end" }] },
    end: { anim: "b", transitions: [{ when: "frames:15", to: "idle" }] },
    idle: { anim: "c" },
  };

  it("is the blast the curl leads to by frames, and the frames until it goes off", () => {
    expect(blastAhead(states, "curl")).toEqual({ name: "blast", after: 8 });
  });

  it("is nothing from the blast itself, nor from a state leading to none", () => {
    expect(blastAhead(states, "blast")).toBeNull();
    expect(blastAhead(states, "end")).toBeNull();
    expect(blastAhead(states, "nowhere")).toBeNull();
  });
});
