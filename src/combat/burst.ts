import type { FrameDef } from "../entity/entityFile";
import type { StateDef, Transition } from "../entity/states";
import type { Rgba } from "../sprites/png";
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
/** Fatigue it costs: none while its look is tried (owner, 2026-12-07); it was 25, more than a counter out of a combo (15) — `plan.md`. */
export const BURST_FATIGUE = 0;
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

/** A drawing's round: the middle of what is drawn, from his feet (x facing-relative, y down), and how far its farthest px is — the head, the feet. */
export interface Round {
  dx: number;
  dy: number;
  radius: number;
}

/** The round of `frame` on `sheet`: what is drawn, not its empty edges (owner, 2026-12-06); null for a frame with nothing drawn. */
export function roundOf(sheet: Rgba, frame: FrameDef): Round | null {
  const drawn = (x: number, y: number) => sheet.data[((frame.y + y) * sheet.width + frame.x + x) * 4 + 3] > 0;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < frame.h; y++) {
    for (let x = 0; x < frame.w; x++) {
      if (!drawn(x, y)) continue;
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
    }
  }
  if (left === Infinity) return null;
  const cx = (left + right + 1) / 2, cy = (top + bottom + 1) / 2;
  let radius = 0;
  // to each drawn px's far corner, so the whole px is inside
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (drawn(x, y)) radius = Math.max(radius, Math.hypot(Math.max(Math.abs(x - cx), Math.abs(x + 1 - cx)), Math.max(Math.abs(y - cy), Math.abs(y + 1 - cy))));
    }
  }
  return { dx: cx - frame.anchor[0], dy: cy - frame.anchor[1], radius };
}

/**
 * The blast round the drawing he bursts in, centred on what is drawn, all of
 * it inside — his head and his feet on its edge (owner, 2026-12-06) — then
 * grown by `grow`. The ball drawn is that circle, and its reach is what hits.
 */
export function blastCircle({ dx, dy, radius }: Round, grow: number): BlastCircle {
  return { dx, dy, start: radius, reach: radius + grow };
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

/** The `frames:` way out of a state, if it has one: where to and after how long. */
function byFrames(def: StateDef): { to: string; after: number } | null {
  const out = def.transitions?.find((t) => typeof t.when === "string" && t.when.startsWith("frames:"));
  return out ? { to: out.to, after: Number((out.when as string).slice("frames:".length)) } : null;
}

/**
 * The blast his curl in state `from` leads to: the first state on, one into
 * the next by frames, that has one, and the frames until it goes off — what
 * its ring grows over, so it is round all of him as the blast lands (owner,
 * 2026-12-07; it was still small in the hit pause). Null from a state with a
 * blast of its own, or one that leads to none.
 */
export function blastAhead(states: Record<string, StateDef>, from: string): { name: string; after: number } | null {
  if (!states[from] || states[from].blast) return null;
  let after = 0;
  const seen = new Set<string>();
  for (let name = from; !seen.has(name); ) {
    seen.add(name);
    const def = states[name];
    if (!def) return null;
    if (def.blast) return { name, after: after + def.blast.from };
    const out = byFrames(def);
    if (!out) return null;
    after += out.after;
    name = out.to;
  }
  return null;
}

