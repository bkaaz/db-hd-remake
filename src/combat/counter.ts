import type { StateDef, StatesFile, Transition } from "../entity/states";
import { windUpCut } from "./smashCharge";
import type { AnimSteps } from "./swing";

/**
 * The counter's states (owner, 2026-11-28; `combat.md` §5), made from each
 * fighter's own: he is gone, then out behind the attacker, striking. Two ways
 * in, one way out, a bar each: the timed one costs no fatigue. What arms
 * one is `counterWindow.ts`. Pure.
 *
 * Rejected for now (owner, 2026-11-28): a teleport behind him without a
 * strike — it waits for the aura (`plan.md`), where Burst Limit has it.
 */

/** Frames he is gone before he comes out behind the attacker. */
const GONE = 6;
/** What each costs, in ki: a bar either way (owner, 2026-11-28; the timed one was half). */
export const COST = { counter: 10, counter_timed: 10 } as const;
/** How far behind him he comes out, sprite px, where no blow of his own says. */
const BEHIND = 40;
/** Nearer than this he comes out inside the attacker's body, not beside it — Gotenks's air kick lands 6 px out (owner, 2026-12-05). */
const NEAREST = 24;

/** The state a counter starts in: armed the easy way, or timed. */
export type CounterState = keyof typeof COST;

/** Whether `name` is one of the counter's states: gone in it, or out of it. */
export const isCounter = (name: string): boolean => name === "counter" || name === "counter_timed" || name === "counter_strike";

/**
 * `file` with the counter's states: gone (`counter`, `counter_timed`), then
 * out behind the attacker striking with his chase's blow, or his S1 where he
 * has none (`counter_strike`) — or `anim`, his own for it (`rush.json`'s
 * `counterAnim`), its wind-up cut as a chase's is, out as close as its hit
 * box's middle. Gone,
 * the attacker stands still, so the blow that comes out lands.
 */
export function withCounter(file: StatesFile, anims: Record<string, AnimSteps> = {}, anim?: string): StatesFile {
  const states = file.states;
  // the chase's blow, not the dash after a body in flight (`dash_chase`), which strikes nothing
  const chase = Object.keys(states).find((n) => n.endsWith("_chase") && states[n].type !== undefined);
  const blow = states[chase ?? "smash_1"];
  if (!blow) return file;
  const gone = (cost: number): StateDef => ({
    anim: blow.anim,
    vel: [0, 0],
    turn: false,
    airborne: true,
    air: [[0, { vx: 0, vy: 0, gravity: 0 }]],
    damage: 0,
    hidden: true,
    invulnerable: true,
    pushless: true,
    cost,
    sound: "teleport_29",
    stillsFoe: true,
    transitions: [{ when: `frames:${GONE}`, to: "counter_strike" }],
  });
  const { transitions = [], quickens: _q, sinksAbove: _s, appears, appearsNear, rises: _r, ...strike } = blow;
  // as close as his blow's middle on him, not as far as it reaches: a chase's far
  // reach is for a body in flight, and a standing one leaning into his own blow,
  // away from the counter, slips it
  const own = anim === undefined ? null : anims[anim];
  if (anim !== undefined && !own) throw new Error(`his counter names ${anim}, no animation of his`);
  const reach = Math.max(own ? middleOfHit(own) : (appearsNear ?? appears ?? BEHIND), NEAREST);
  // none of the chase's ways on: a vanish asks a chase, and this is none
  const ways: Transition[] = chase ? transitions.filter((t) => !t.to.includes("_vanish")) : [{ when: "animEnd", to: "idle" }];
  return {
    ...file,
    states: {
      ...states,
      counter: gone(COST.counter),
      counter_timed: gone(COST.counter_timed),
      counter_strike: {
        // his own drawing, swung at once as the chase's is (owner, 2026-11-28): the chase's cut is its own blow's
        ...(own && anim ? { ...withoutTiming(strike), anim, ...(windUpCut(own.steps) > 0 && { startsAt: windUpCut(own.steps) }) } : strike),
        // nor the charged blow's brace: it is struck at once
        braces: undefined,
        bracesFor: undefined,
        appears: reach,
        appearsNear: reach,
        appearsBehind: true,
        replays: true,
        forces: true,
        // paid for: its damage keeps the scaling's floor for paid blows
        paid: true,
        stillsFoe: true,
        transitions: ways,
      },
    },
  };
}

/** The state without what times it to its own drawing: where in it he starts. */
function withoutTiming({ startsAt: _s, ...rest }: StateDef): StateDef {
  return rest;
}

/** Sprite px ahead of him to the middle of `anim`'s last hit box: where his blow lands on him. */
function middleOfHit(anim: AnimSteps): number {
  const step = [...anim.steps].reverse().find((st) => st.boxes?.some((b) => b.type === "hit"));
  const box = step?.boxes?.find((b) => b.type === "hit") as { x?: number; w?: number } | undefined;
  return Math.round((box?.x ?? 0) + (box?.w ?? 0) / 2);
}
