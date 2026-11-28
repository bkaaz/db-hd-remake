import type { StateDef } from "../entity/states";
import { COST, type CounterState } from "./counter";

/**
 * What arms a counter, and for how long (owner, 2026-11-28; `combat.md` §5).
 * Every counter strikes. On his feet two ways: guard with towards, the easy
 * one, a wide window; guard alone, timed, a narrow one, and no fatigue. A bar
 * of ki either way.
 * Away with guard is a guard, never a counter. Reeling — the rush's flinch
 * too — or in an exchange, where sides change too fast to tell, guard alone. Only while the opponent
 * attacks and only with the ki for it: a guard put up at nothing is a guard.
 * On a full fatigue gauge only the timed one, which costs none.
 * A window that runs out unmet costs nothing and locks nothing out (owner,
 * 2026-11-28): the timed one is paid in ki alone, its reward; the rest in ki
 * and fatigue. Pure.
 */

/** Where a counter is armed from: on his feet, guarding or in the air; reeling from a blow; or a blow of his countered, against the counter's. */
export type CounterFrom = "neutral" | "reaction" | "exchange";

/** The counter's numbers the balance tab tunes (`ui/tuning.ts`). */
export interface CounterTuning {
  /** Frames guard with towards stays armed, on his feet. */
  neutral: number;
  /** Frames guard alone stays armed, on his feet: narrower, and cheaper. */
  timed: number;
  /** Frames guard stays armed reeling. */
  reaction: number;
  /** Frames everyone stops as the first counter of an exchange comes in, the screen dimming; the later ones shorter (`counterPause`). */
  pause: number;
  /** Fatigue a counter costs from neutral or in an exchange (`combat/fatigue.ts`). */
  tireNeutral: number;
  /** Fatigue a counter costs reeling: more, an escape out of a combo being worth more. */
  tireReaction: number;
}
export const COUNTER_TUNING: Readonly<CounterTuning> = { neutral: 9, timed: 5, reaction: 8, pause: 12, tireNeutral: 10, tireReaction: 15 };
/** Each counter's pause against the first's, by which of an exchange it is: an exchange keeps its pace. */
const PAUSE_SHARE = [1, 2 / 3, 1 / 2];

/** Frames everyone stops as the `depth`th counter of an exchange comes in (1 the first). */
export const counterPause = (first: number, depth: number): number => Math.round(first * (PAUSE_SHARE[depth - 1] ?? PAUSE_SHARE[PAUSE_SHARE.length - 1]));
/** An exchange's windows, by which counter of it this is (the first is neutral's or a reaction's): shorter each time, and none past the last. */
const EXCHANGE_WINDOW = [0, 0, 6, 4];
/** Fatigue the counter `to` armed from `from` costs, by `tuning`: the timed one none, its reward for being hard to land. */
export function counterFatigue(to: CounterState, from: CounterFrom, tuning: CounterTuning): number {
  if (to === "counter_timed") return 0;
  return from === "reaction" ? tuning.tireReaction : tuning.tireNeutral;
}

/** Where a press may arm from, and an exchange's window, which no tuning sets. */
export interface CounterArm {
  from: CounterFrom;
  window?: number;
}

/** This frame's hands, as the counter reads them, and what they meet. */
export interface CounterHands {
  guardPressed: boolean;
  guardHeld: boolean;
  towards: boolean;
  away: boolean;
  /** The opponent is in a blow, or gone in one coming: a guard put up at anything else is a guard. */
  foeAttacking: boolean;
  ki: number;
  /** His fatigue gauge is full: no counter that costs fatigue (`combat/fatigue.ts`). */
  spent: boolean;
}

/**
 * Guard pressed, or towards pressed with guard held (guarding, a direction as
 * the blow comes), armed for its window: the state a blow landing meanwhile
 * sends him into, or none.
 */
export class CounterWindow {
  private to: CounterState | null = null;
  private left = 0;
  private wasTowards = false;
  /** Where the armed one was armed from, for what it costs. */
  from: CounterFrom = "neutral";
  tuning: CounterTuning = { ...COUNTER_TUNING };

  /** This frame's hands; nothing where he may not (`arm` null). */
  read({ guardPressed, guardHeld, towards, away, foeAttacking, ki, spent }: CounterHands, arm: CounterArm | null): void {
    const newlyTowards = towards && !this.wasTowards;
    this.wasTowards = towards;
    // armed already, a press does not draw it out: mashed, it runs out all the same
    if (arm === null || this.to !== null || !foeAttacking || !(guardPressed || (guardHeld && newlyTowards))) return;
    const [to, window] = this.pick(arm, towards, away);
    if (window <= 0 || COST[to] > ki || (spent && counterFatigue(to, arm.from, this.tuning) > 0)) return;
    this.to = to;
    this.left = window;
    this.from = arm.from;
  }

  /** What `arm` arms with these hands: on his feet towards the easy one, alone the timed one, away nothing (a window of 0). */
  private pick(arm: CounterArm, towards: boolean, away: boolean): [CounterState, number] {
    if (arm.from === "exchange") return ["counter", arm.window ?? 0];
    if (arm.from === "reaction") return ["counter", this.tuning.reaction];
    if (towards && !away) return ["counter", this.tuning.neutral];
    return ["counter_timed", away ? 0 : this.tuning.timed];
  }

  /** One frame gone: a window run out unmet shuts. */
  tick(): void {
    if (this.left > 0 && --this.left === 0) this.to = null;
  }

  /** The counter a blow landing now meets, if armed. */
  get armed(): CounterState | null {
    return this.to;
  }

  /** Spent: a blow met it. */
  clear(): void {
    this.to = null;
    this.left = 0;
  }
}

/**
 * Where a body in `def` may arm a counter from, or null: on his feet or in
 * the air, guarding or not; reeling from any blow, the rush's flinch too
 * (owner, 2026-11-28: a rush that lands may be escaped, as in Burst Limit);
 * never in an attack or a vanish, nor down or getting up (untouchable).
 */
export function counterFrom(def: StateDef | undefined): Exclude<CounterFrom, "exchange"> | null {
  if (!def || def.hidden || def.invulnerable) return null;
  const rank = def.rank ?? 0;
  if (rank === 0) return !def.damage && def.type === undefined ? "neutral" : null;
  return rank <= 3 ? "reaction" : null;
}

/**
 * What a press may arm in `def`: where its blow was countered, a counter of
 * the counter coming — the next of an exchange whose last was the opponent's
 * `foeCounter`th, none past the third; elsewhere where `counterFrom` says.
 */
export function armFor(def: StateDef | undefined, countered: boolean, foeCounter: number): CounterArm | null {
  if (countered) {
    const window = EXCHANGE_WINDOW[foeCounter + 1] ?? 0;
    return foeCounter > 0 && window > 0 ? { from: "exchange", window } : null;
  }
  const from = counterFrom(def);
  return from && { from };
}

/** Whether a body in `def` attacks: in a blow, or gone in one coming (a vanish, a counter). */
export const attacks = (def: StateDef | undefined): boolean => !!def && (!!def.damage || def.type !== undefined || !!def.hidden);
