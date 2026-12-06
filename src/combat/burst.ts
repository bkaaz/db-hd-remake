import type { StateDef, Transition } from "../entity/states";
import { counterFrom } from "./counterWindow";
import { PUSH_FRICTION } from "./knockback";

/**
 * The combo break (owner, 2026-12-06; `combat.md` §5), after Burst Limit's
 * mega crush: RB with Ki, and he curls up and bursts with anger where he is —
 * on his feet, in the air, guarding, or in a combo. Easy to do and dear: ki and fatigue, and a
 * whiff stands in its end where it can be hit. It may come wherever a counter
 * may be armed, but needs no blow coming, and from a blow of his countered;
 * never where he is held, nor against a throw or an ultimate. It beats a
 * vanish or a counter coming at him (owner, 2026-12-06). Pure.
 */

/** Ki it costs: two bars. */
export const BURST_COST = 20;
/** Fatigue it costs: more than a counter out of a combo (15), an escape that needs no timing. */
export const BURST_FATIGUE = 25;
/** Frames a press waits through a hit pause, so one made as the blow lands is not lost. */
export const BURST_BUFFER = 8;
/** Fatigue a guard that holds the blast takes: Burst Limit's 8. */
export const BLAST_GUARD_FATIGUE = 8;

/** This frame's hands, as the break reads them. */
export interface BurstHands {
  blastPressed: boolean;
  boostPressed: boolean;
  blastHeld: boolean;
  boostHeld: boolean;
  /** Forward, back or down held: a direction + Ki is a special, RB boosting it. */
  aimed: boolean;
}

/**
 * Ki pressed with RB held, or the two at once, no direction held. On his feet
 * RB pressed with Ki held boosts a charge, and a direction + Ki with RB is a
 * special (Cell's Tri Eruption, the Kamehameha out of the dash) — but reeling,
 * or with his blow countered, any order breaks: nothing is charged or aimed
 * there (owner, 2026-12-06; rejected: LB with guard, which Burst Limit's RT + B
 * replaced, and RB with guard, which a reeling body's counter takes).
 */
export function burstChord({ blastPressed, boostPressed, blastHeld, boostHeld, aimed }: BurstHands, reeling: boolean): boolean {
  if (!blastHeld || !boostHeld) return false;
  if (reeling) return blastPressed || boostPressed;
  return blastPressed && !aimed;
}

/** The blast as it goes off: its middle from his feet (x facing-relative, y down), how big it starts and how far it reaches — px of his drawing. */
export interface BlastCircle {
  dx: number;
  dy: number;
  start: number;
  reach: number;
}

/**
 * Round the drawing he bursts in, centred on it — the whole drawing inside
 * it, its corners on it (owner, 2026-12-06) — then grown by `grow`: a tall
 * fighter's blast is bigger. The ball drawn is that circle, and its reach is
 * what hits.
 */
export function blastCircle({ w, h, anchor }: { w: number; h: number; anchor: [number, number] }, grow: number): BlastCircle {
  const start = Math.hypot(w, h) / 2;
  return { dx: w / 2 - anchor[0], dy: h / 2 - anchor[1], start, reach: start + grow };
}

/** RB with Ki, kept through a hit pause and a few frames more, till he may burst. */
export class BurstAsk {
  private left = 0;

  /** This frame's hands, reeling or not (`burstChord`); a pause ages nothing. */
  read(hands: BurstHands, reeling: boolean, frozen: boolean): void {
    if (burstChord(hands, reeling)) this.left = BURST_BUFFER;
    else if (!frozen && this.left > 0) this.left--;
  }

  get asked(): boolean {
    return this.left > 0;
  }

  clear(): void {
    this.left = 0;
  }
}

/** Where he stands, as the break asks. */
export interface BurstWhere {
  ki: number;
  /** Panting from a spent gauge: he has no break, as no counter. */
  panting: boolean;
  /** The opponent holds him in a throw or an ultimate (`foeHolds`). */
  foeHolds: boolean;
  /** His blow in `def` met a counter: the counter's strike is coming, and the break beats it. */
  countered: boolean;
}

/** Whether a body in `def` may burst now. */
export function mayBurst(def: StateDef | undefined, { ki, panting, foeHolds, countered }: BurstWhere): boolean {
  return (counterFrom(def) !== null || countered) && ki >= BURST_COST && !panting && !foeHolds;
}

/** Whether an opponent in `def` stops a break: in a throw or a seize, or in an ultimate (down + Ki, `StateMachine.inUltimate`). */
export const holds = (def: StateDef | undefined, inUltimate: boolean): boolean => inUltimate || (!!def && (def.grab !== undefined || def.seize !== undefined));

/** How far a body's nearest box is from `x`, world px, across: 0 where one covers it, Infinity where it has none. */
export function nearestEdge(x: number, boxes: readonly { x: number; w: number }[]): number {
  return Math.min(...boxes.map((b) => Math.max(0, b.x - x, x - (b.x + b.w))));
}

/**
 * The shove, px a frame, whose friction run carries a body `gap` px within
 * `frames`: a guard that held the blast slides out past its reach.
 */
export function shoveToClear(gap: number, frames: number): number {
  if (gap <= 0 || frames <= 0) return 0;
  // the run of n frames from speed v covers n·v − friction·n(n−1)/2, n no more than the frames the speed lasts
  for (let v = PUSH_FRICTION; ; v += PUSH_FRICTION) {
    const n = Math.min(frames, Math.floor(v / PUSH_FRICTION));
    if (n * v - (PUSH_FRICTION * n * (n - 1)) / 2 >= gap) return v;
  }
}

/**
 * Frames he holds the combo break's ball from state `from` on: each state
 * marked `burstBall`, one into the next, as long as its `frames:` way out
 * says — what his whitening fades over (`fx/shock.ts`).
 */
export function ballHeldFor(states: Record<string, StateDef>, from: string): number {
  let total = 0;
  const seen = new Set<string>();
  for (let name: string | undefined = from; name && states[name]?.burstBall && !seen.has(name); ) {
    seen.add(name);
    const out: Transition | undefined = states[name].transitions?.find((t) => typeof t.when === "string" && t.when.startsWith("frames:"));
    if (!out) break;
    total += Number((out.when as string).slice("frames:".length));
    name = out.to;
  }
  return total;
}
