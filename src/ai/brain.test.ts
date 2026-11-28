import { describe, expect, it } from "vitest";
import { AI_STANDING, Ai, type AiSetup } from "./brain";
import type { Body, Sight } from "./sight";

const body = (x: number, more: Partial<Body> = {}): Body => ({
  x,
  facing: 1,
  state: "stand",
  airborne: false,
  attacking: false,
  stunned: false,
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
    const sight: Sight = { me: body(meX), foe: body(x, { facing: -1, ...more }) };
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
    const inputs = play({ defence: 100, aggression: 0, reaction: 12 }, 60, (f) => ({ x: 160, attacking: f >= 20 && f < 40 }));
    const first = inputs.findIndex((w) => w.holding.guard);
    expect(first).toBe(32);
  });

  it("never guards with no defence", () => {
    const inputs = play({ defence: 0 }, 600, (f) => ({ x: 160, attacking: f % 60 < 20 }));
    expect(inputs.some((w) => w.holding.guard)).toBe(false);
  });

  it("never swings with no aggression, and soon swings with all of it, in reach", () => {
    expect(play({ aggression: 0, defence: 0 }, 600, () => ({ x: 140 })).some(pressedAny)).toBe(false);
    expect(play({ aggression: 100, defence: 0 }, 120, () => ({ x: 140 })).some((w) => w.attack)).toBe(true);
  });

  it("walks towards him from far, and not away", () => {
    const inputs = play({ aggression: 100, defence: 0 }, 120, () => ({ x: 400 }));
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

  it("presses nothing while it reels", () => {
    const ai = new Ai({ ...AI_STANDING, aggression: 100, defence: 0 });
    const inputs = Array.from({ length: 60 }, () => ai.input({ me: body(100, { stunned: true }), foe: body(140, { facing: -1 }) }));
    expect(inputs.some((w) => pressedAny(w) || w.left || w.right)).toBe(false);
  });
});
