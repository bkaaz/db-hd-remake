import { describe, expect, it } from "vitest";
import { AI_STANDING, Ai, type AiSetup } from "./brain";
import type { Body, Sight } from "./sight";

const body = (x: number, more: Partial<Body> = {}): Body => ({
  x,
  facing: 1,
  state: "stand",
  airborne: false,
  attacking: false,
  canHit: false,
  stunned: false, reacting: false,
  hits: 0,
  gone: false,
  lying: false,
  chaseable: false,
  flown: 0,
  ki: 30,
  ...more,
});

/** The AI at `meX`, him at `foeX`, for each frame: his attacks on the frames `attacksOn` says. */
function play(setup: Partial<AiSetup>, frames: number, foeAt: (f: number) => Partial<Body> & { x: number }, meX = 100) {
  const ai = new Ai({ ...AI_STANDING, ...setup });
  return Array.from({ length: frames }, (_, f) => {
    const { x, ...more } = foeAt(f);
    const sight: Sight = { me: body(meX), foe: body(x, { facing: -1, ...more }), landed: 0 };
    return ai.input(sight);
  });
}

const pressedAny = (w: ReturnType<Ai["input"]>) => w.attack || w.smash || w.guard || w.blast;

describe("Ai", () => {
  it("plays the same hands again for the same seed", () => {
    const run = () => JSON.stringify(play({ seed: 42 }, 600, (f) => ({ x: 140 + (f % 50), attacking: f % 90 < 20 })));
    expect(run()).toBe(run());
  });

  it("plays other hands for another seed", () => {
    const run = (seed: number) => JSON.stringify(play({ seed }, 600, (f) => ({ x: 140 + (f % 50), attacking: f % 90 < 20 })));
    expect(run(1)).not.toBe(run(2));
  });

  it("guards a blow coming exactly `reaction` frames after it began, never before", () => {
    const inputs = play({ defence: 100, counters: 0, aggression: 0, reaction: 12 }, 60, (f) => ({ x: 160, attacking: f >= 20 && f < 40 }));
    const first = inputs.findIndex((w) => w.holding.guard);
    expect(first).toBe(32);
  });

  it("never guards with no defence", () => {
    const inputs = play({ defence: 0, counters: 0 }, 600, (f) => ({ x: 160, attacking: f % 60 < 20 }));
    expect(inputs.some((w) => w.holding.guard)).toBe(false);
  });

  it("never swings with no aggression, and soon swings with all of it, in reach", () => {
    expect(play({ aggression: 0, defence: 0, specials: 0 }, 600, () => ({ x: 140 })).some(pressedAny)).toBe(false);
    expect(play({ aggression: 100, defence: 0 }, 120, () => ({ x: 140 })).some((w) => w.attack)).toBe(true);
  });

  it("walks towards him from far, and not away", () => {
    const inputs = play({ aggression: 100, defence: 0, specials: 0 }, 120, () => ({ x: 400 }));
    expect(inputs.filter((w) => w.right).length).toBeGreaterThan(60);
    expect(inputs.some((w) => w.left)).toBe(false);
  });

  it("swings at nothing on the floor", () => {
    expect(play({ aggression: 100, defence: 0 }, 300, () => ({ x: 140, lying: true })).some(pressedAny)).toBe(false);
  });

  it("holds an ender's direction past its Smash, while its blow lasts", () => {
    const inputs = play({ aggression: 100, defence: 0, seed: 7 }, 600, () => ({ x: 140 }));
    const smash = inputs.findIndex((w, i) => w.smash && (w.right || w.left || w.down) && i + 4 < inputs.length);
    expect(smash).toBeGreaterThan(-1);
    const dir = (w: (typeof inputs)[number]) => [w.right, w.left, w.down].join();
    expect(dir(inputs[smash + 4])).toBe(dir(inputs[smash]));
  });

  it("counters a blow coming on its feet with guard and towards, all of them with all of it", () => {
    const inputs = play({ counters: 100, reaction: 0 }, 40, (f) => ({ x: 160, attacking: f >= 10 }));
    expect(inputs[10].guard && inputs[10].right).toBe(true);
  });

  it("counters while it reels with guard alone, past the hit's pause", () => {
    const ai = new Ai({ ...AI_STANDING, counters: 100 });
    const inputs = Array.from({ length: 40 }, (_, f) =>
      ai.input({ me: body(100, { stunned: f >= 2, hits: f >= 2 ? 1 : 0 }), foe: body(140, { facing: -1, attacking: true, state: "rush_1" }), landed: 0 }),
    );
    const at = inputs.findIndex((w) => w.guard);
    expect(at).toBeGreaterThanOrEqual(12);
    expect(at).toBeLessThanOrEqual(32);
    expect(inputs[at].right || inputs[at].left).toBe(false);
  });

  it("chases a body sent flying with RB, and never with no chase", () => {
    const flying = (f: number) => ({ x: 220, chaseable: f >= 5, state: f >= 5 ? "sent_off" : "stand" });
    expect(play({ chase: 100, reaction: 0, aggression: 0 }, 30, flying).some((w) => w.boost)).toBe(true);
    expect(play({ chase: 0, reaction: 0 }, 300, flying).some((w) => w.boost)).toBe(false);
  });

  it("shoots from far with specials, and never without", () => {
    expect(play({ specials: 100, aggression: 0 }, 300, () => ({ x: 400 })).some((w) => w.blast)).toBe(true);
    expect(play({ specials: 0 }, 600, () => ({ x: 400 })).some((w) => w.blast)).toBe(false);
  });

  it("punishes a blow of his spent close by, with all of its aggression", () => {
    const inputs = play({ aggression: 100, defence: 0, counters: 0, reaction: 0 }, 30, (f) => ({ x: 150, attacking: f < 20, canHit: f < 10 }));
    expect(inputs[10].attack).toBe(true);
  });

  it("puts a guard up as he walks into reach, and never without defence", () => {
    const walksIn = (f: number) => ({ x: 300 - f * 4 });
    const at = (setup: Partial<AiSetup>) => play({ aggression: 0, specials: 0, reaction: 0, ...setup }, 60, walksIn).findIndex((w) => w.holding.guard);
    expect(at({ defence: 100 })).toBe(23);
    expect(at({ defence: 0 })).toBe(-1);
  });

  it("chooses nothing while it reacts to a blow or lies on the floor", () => {
    for (const more of [{ reacting: true }, { lying: true }]) {
      const chosen: string[] = [];
      const ai = new Ai({ ...AI_STANDING, aggression: 100 }, (text) => chosen.push(text));
      for (let f = 0; f < 60; f++) ai.input({ me: body(100, more), foe: body(140, { facing: -1 }), landed: 0 });
      expect(chosen).toEqual([]);
    }
  });

  it("presses nothing while it reels", () => {
    const ai = new Ai({ ...AI_STANDING, aggression: 100, defence: 0, counters: 0 });
    const inputs = Array.from({ length: 60 }, () => ai.input({ me: body(100, { stunned: true }), foe: body(140, { facing: -1 }), landed: 0 }));
    expect(inputs.some((w) => pressedAny(w) || w.left || w.right)).toBe(false);
  });
});
