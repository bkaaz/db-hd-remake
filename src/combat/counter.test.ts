import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { withCounter } from "./counter";

describe("withCounter", () => {
  const base: StatesFile = {
    initial: "idle",
    states: {
      idle: { anim: "i", transitions: [] },
      jump_fall: { anim: "f", airborne: true, transitions: [{ when: "landed", to: "land" }] },
      smash_1: { anim: "s1", damage: 26, type: "knockback", transitions: [{ when: "animEnd", to: "idle" }] },
      smash_1_chase: { anim: "k", damage: 36, type: "sendoff", appears: 52, appearsNear: 28, quickens: 0.25, airborne: true, transitions: [{ when: ["chase", "pressed:boost"], to: "smash_1_vanish" }, { when: "animEnd", to: "jump_fall" }] },
    },
  };

  it("strikes with his chase's blow out behind him, the attacker held, for a bar", () => {
    const { states } = withCounter(base);
    expect(states.counter).toMatchObject({ hidden: true, invulnerable: true, cost: 10, stillsFoe: true, transitions: [{ when: "frames:6", to: "counter_strike" }] });
    // as close as the blow's middle on him, where a chase comes out near
    expect(states.counter_strike).toMatchObject({ anim: "k", damage: 36, type: "sendoff", appears: 28, appearsNear: 28, appearsBehind: true, stillsFoe: true });
    expect(states.counter_strike.quickens).toBeUndefined();
    // no vanish off it: a chase asks one, a counter does not
    expect(states.counter_strike.transitions).toEqual([{ when: "animEnd", to: "jump_fall" }]);
  });

  it("strikes with the chase's blow, never the dash after a body in flight, whatever their order", () => {
    // the dash's name ends as the chase's does, and a counter out of it came out on the floor striking nothing
    const dash = { anim: "m0a", appears: 40, transitions: [{ when: "frames:4", to: "idle" }] };
    const { states } = withCounter({ ...base, states: { dash_chase: dash, ...base.states } });
    expect(states.counter_strike).toMatchObject({ anim: "k", damage: 36, type: "sendoff", airborne: true });
  });

  it("comes in the timed way for a bar too, to the same strike", () => {
    const { states } = withCounter(base);
    expect(states.counter_timed).toMatchObject({ hidden: true, cost: 10, stillsFoe: true, transitions: [{ when: "frames:6", to: "counter_strike" }] });
    expect(states.counter_away).toBeUndefined();
    expect(states.counter_behind).toBeUndefined();
  });

  it("strikes with his own blow where he names one, its wind-up cut as a chase's, as close as its hit box's middle", () => {
    const anims = { air: { steps: [{ dur: 4 }, { dur: 4 }, { dur: 3, boxes: [{ type: "hit", x: 20, y: 0, w: 30, h: 10 }] }, { dur: 6 }] } };
    const chase = { ...base.states.smash_1_chase, startsAt: 5 };
    const { states } = withCounter({ ...base, states: { ...base.states, smash_1_chase: chase } }, anims as never, "air");
    expect(states.counter_strike).toMatchObject({ anim: "air", damage: 36, appears: 35, appearsNear: 35, appearsBehind: true });
    // 8 frames of wind-up, cut to the chase's 3
    expect(states.counter_strike.startsAt).toBe(5);
    expect(() => withCounter(base, {}, "nope")).toThrow(/no animation of his/);
  });

  it("comes out beside the attacker, never inside him, where his blow lands close to his body", () => {
    const anims = { air: { steps: [{ dur: 4 }, { dur: 4, boxes: [{ type: "hit", x: -6, y: 0, w: 23, h: 10 }] }] } };
    const { states } = withCounter(base, anims as never, "air");
    expect(states.counter_strike).toMatchObject({ appears: 24, appearsNear: 24 });
    // and where it is his chase's blow, come out near
    const near = { ...base.states.smash_1_chase, appearsNear: 6 };
    expect(withCounter({ ...base, states: { ...base.states, smash_1_chase: near } }).states.counter_strike).toMatchObject({ appears: 24 });
  });

  it("strikes with his S1 where he has no chase", () => {
    const { smash_1_chase: _, ...rest } = base.states;
    const { states } = withCounter({ ...base, states: rest });
    expect(states.counter_strike).toMatchObject({ anim: "s1", type: "knockback", appears: 40, appearsBehind: true, transitions: [{ when: "animEnd", to: "idle" }] });
  });
});
