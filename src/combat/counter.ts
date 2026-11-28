import type { StateDef, StatesFile, Transition } from "../entity/states";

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

/** The state a counter starts in: armed the easy way, or timed. */
export type CounterState = keyof typeof COST;

/** Whether `name` is one of the counter's states: gone in it, or out of it. */
export const isCounter = (name: string): boolean => name === "counter" || name === "counter_timed" || name === "counter_strike";

/**
 * `file` with the counter's states: gone (`counter`, `counter_timed`), then
 * out behind the attacker striking with his chase's blow, or his S1 where he
 * has none (`counter_strike`). Gone, the attacker stands still, so the blow
 * that comes out lands.
 */
export function withCounter(file: StatesFile): StatesFile {
  const states = file.states;
  const chase = Object.keys(states).find((n) => n.endsWith("_chase"));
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
  const reach = appearsNear ?? appears ?? BEHIND;
  // none of the chase's ways on: a vanish asks a chase, and this is none
  const ways: Transition[] = chase ? transitions.filter((t) => !t.to.includes("_vanish")) : [{ when: "animEnd", to: "idle" }];
  return {
    ...file,
    states: {
      ...states,
      counter: gone(COST.counter),
      counter_timed: gone(COST.counter_timed),
      counter_strike: { ...strike, appears: reach, appearsNear: reach, appearsBehind: true, replays: true, forces: true, stillsFoe: true, transitions: ways },
    },
  };
}
