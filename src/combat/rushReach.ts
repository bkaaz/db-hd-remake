import { groundSpeed, type StateDef, type StatesFile } from "../entity/states";
import { withHitTypes } from "./hitTypes";
import { shoveAfter } from "./knockback";
import { startupOf } from "./swing";

/**
 * Whether each blow of the rush still reaches him after the last one pushed
 * him back (owner, 2026-11-29): the step forward against the push,
 * frame by frame, the next press made as late as its window allows. And
 * whether the last blow throws him past where A1 reaches, so a finished rush
 * ends in neutral. Against an open floor: a wall only stops the push, which
 * can only help.
 *
 * Pure: the two fighters' states (hit types applied) and animations in.
 */

/** A box as the reach reads it; one without a place (a blow's in a test) is not measured. */
interface Box {
  type: string;
  x?: number;
  w?: number;
}
export interface ReachAnim {
  steps: { dur: number; boxes?: Box[] }[];
}

/** Whom each blow of a rush steps in to reach — the one `rush.test.ts` measures against (owner, 2026-12-05). */
export const REACH_FOE = "goku";

/** One side: its states with hit types applied, its animations. */
export interface Side {
  states: StatesFile;
  anims: Record<string, ReachAnim>;
}

/** How far apart A1 (`first`) lands at its furthest: its first active frame, its box's tip on his body's front. -Infinity when its boxes have no place. */
export function a1Reach(attacker: Side, defender: Side, first: string): number {
  const blow = attacker.states.states[first];
  const anim = attacker.anims[blow?.anim ?? ""];
  const idle = defender.anims[defender.states.states.idle?.anim ?? ""];
  return front(anim, startupOf(anim) + 1, "hit") + front(idle, 1, "hurt");
}

/** How far apart A1 (`first`) lands with the near edge of its box on his body's front: well inside its reach. -Infinity when its boxes have no place. */
export function a1Close(attacker: Side, defender: Side, first: string): number {
  const blow = attacker.states.states[first];
  const anim = attacker.anims[blow?.anim ?? ""];
  const idle = defender.anims[defender.states.states.idle?.anim ?? ""];
  const boxes = (stepAt(anim, startupOf(anim) + 1)?.boxes ?? []).filter((b) => b.type === "hit" && b.x !== undefined);
  return boxes.length === 0 ? -Infinity : Math.min(...boxes.map((b) => b.x!)) + front(idle, 1, "hurt");
}

/** One link of the line, in px: how far the next blow's box reached into him (below 0, how far short), and how far apart they stood then. */
export interface Reach {
  from: string;
  to: string;
  margin: number;
  distance: number;
}

/** The step of `anim` playing on frame `frame` of it, counted from 1: past its end, the last, held. */
function stepAt(anim: ReachAnim | undefined, frame: number): ReachAnim["steps"][number] | undefined {
  let end = 0;
  for (const step of anim?.steps ?? []) {
    end += step.dur;
    if (frame <= end) return step;
  }
  return anim?.steps.at(-1);
}

/** How far ahead of his anchor his boxes of `type` reach on that frame; -Infinity with none. */
function front(anim: ReachAnim | undefined, frame: number, type: string): number {
  const boxes = (stepAt(anim, frame)?.boxes ?? []).filter((b) => b.type === type && b.x !== undefined && b.w !== undefined);
  return boxes.length === 0 ? -Infinity : Math.max(...boxes.map((b) => b.x! + b.w!));
}

/** The defender after a blow: the reaction he is in, how long, and his shove. */
class Reeling {
  private frame = 0;
  private shove: number;

  constructor(
    private readonly def: StateDef,
    private readonly anim: ReachAnim | undefined,
    private readonly hitstun: number,
    pushes: number | undefined,
  ) {
    this.shove = pushes ?? def.shove ?? 0;
  }

  /** Px he moves away this frame. */
  step(): number {
    const free = this.frame >= this.hitstun;
    const away = free ? 0 : -(groundSpeed(this.def, this.frame) + this.shove);
    this.shove = shoveAfter(this.shove, this.frame + 1, this.def.shoveFor);
    this.frame++;
    return away;
  }

  get hurtFront(): number {
    return front(this.anim, this.frame + 1, "hurt");
  }
}

/**
 * The rush's line as `attacker` plays it into `defender`: each link's margin,
 * A1 landed `start` px from him — at the furthest it reaches where none is
 * given — the worse of every press made as early as a hit lets it and as late
 * as its window does: a faster step favours the late one, a stronger push the
 * early one. The distance is the late one's. Nothing for a line of one blow.
 */
export function rushReach(attacker: Side, defender: Side, line: readonly string[], baseHitstun: number, start?: number): Reach[] {
  const early = played(attacker, defender, line, baseHitstun, start, true);
  return played(attacker, defender, line, baseHitstun, start, false).map((r, i) => ({ ...r, margin: Math.min(r.margin, early[i]?.margin ?? r.margin) }));
}

/** The line with every press `early`, the first frame after its blow's hit pause, or at its window's end. */
function played(attacker: Side, defender: Side, line: readonly string[], baseHitstun: number, start: number | undefined, early: boolean): Reach[] {
  if (line.length < 2) return [];
  const { states } = attacker.states;
  let d = start ?? a1Reach(attacker, defender, line[0]);
  // boxes with no place, as a test's: nothing to measure
  if (!Number.isFinite(d)) return [];
  const reach: Reach[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const blow = states[line[i]];
    const next = states[line[i + 1]];
    const reaction = defender.states.states[blow.onHit ?? ""];
    if (!reaction) break;
    const him = new Reeling(reaction, defender.anims[reaction.anim], blow.hitstun ?? baseHitstun, blow.pushes);
    // the rest of this blow, to the frame its cancel takes the press
    const landed = startupOf(attacker.anims[blow.anim]) + 1;
    const press = early ? landed + 1 : (blow.cancelBy ?? landed);
    for (let f = landed; f < press; f++) d += him.step() - groundSpeed(blow, f);
    // the next blow, until its box first reaches him or its active frames end
    const anim = attacker.anims[next.anim];
    let best = -Infinity;
    for (let f = 1; f <= anim.steps.reduce((n, s) => n + s.dur, 0); f++) {
      d += him.step() - groundSpeed(next, f - 1);
      const tip = front(anim, f, "hit");
      if (tip === -Infinity) {
        if (best > -Infinity) break;
        continue;
      }
      best = Math.max(best, tip + him.hurtFront - d);
      if (best >= 0) break;
    }
    reach.push({ from: line[i], to: line[i + 1], margin: Math.round(best), distance: Math.round(d) });
  }
  return reach;
}

/**
 * `states` with each blow of `line` stepping in as fast as it needs to reach
 * him from where A1 lands furthest (owner, 2026-11-29: computed, not picked):
 * a blow that falls short steps that much faster through its own wind-up,
 * which plays however early or late it was pressed — a step after the last
 * blow's hit would be cut short by an early press. Against `foe`, Goku as the
 * rush's test measures it (owner, 2026-12-05): measured against himself, a
 * fighter wider than Goku fell short of him. Himself where none is given.
 * Writes into `states`.
 */
export function withReach(file: StatesFile, states: Record<string, StateDef>, anims: Record<string, ReachAnim>, line: readonly string[], baseHitstun: number, foe?: Side): void {
  const side = (): Side => ({ states: withHitTypes({ ...file, states }), anims });
  for (let i = 0; i + 1 < line.length; i++) {
    const link = rushReach(side(), foe ?? side(), line, baseHitstun)[i];
    if (!link || link.margin >= 0) continue;
    const slot = line[i + 1];
    const def = states[slot];
    const windup = startupOf(anims[def.anim]);
    if (windup === 0 || !def.velAt) continue;
    const more = Math.ceil((-link.margin * 64) / windup) / 64;
    states[slot] = { ...def, velAt: [[0, def.velAt[0][1] + more], ...def.velAt.slice(1)] };
  }
}

/**
 * The launch `reaction` throws him up with: one driven down into the floor
 * is off it at once, so it is the flight of the reaction he bounces into
 * (`driven` → `driven_up`, the bounce's knockback).
 */
function flownLaunch(states: Record<string, StateDef>, reaction: string): StateDef["launch"] {
  const launch = states[reaction]?.launch;
  if (!launch || (launch[1] ?? 0) <= 0) return launch;
  const off = states[reaction].transitions?.find((t) => t.when === "landed")?.to;
  return off === undefined ? undefined : states[off]?.launch;
}

/**
 * Px past A1's reach the line's last blow throws him, from where it lands —
 * below 0, a finished rush leaves him in reach of a new one rather than in
 * neutral (audit 2026-11-29, §10.2). The flight is its reaction's launch on
 * his gravity, to the floor; A1's reach counts its step through the wind-up.
 */
export function thrownPast(attacker: Side, defender: Side, line: readonly string[], baseHitstun: number, gravity: number): number | null {
  const links = rushReach(attacker, defender, line, baseHitstun);
  const last = attacker.states.states[line[line.length - 1]];
  const launch = flownLaunch(defender.states.states, last?.onHit ?? "");
  if (links.length === 0 || !launch || gravity <= 0) return null;
  const [vx, vy] = launch.map((v) => Math.abs(v ?? 0));
  const flight = vx * ((2 * vy) / gravity);
  const first = attacker.states.states[line[0]];
  const startup = startupOf(attacker.anims[first.anim]);
  let stepIn = 0;
  for (let f = 0; f < startup; f++) stepIn += groundSpeed(first, f);
  const idle = defender.anims[defender.states.states.idle?.anim ?? ""];
  const a1 = front(attacker.anims[first.anim], startup + 1, "hit") + front(idle, 1, "hurt") + stepIn;
  return Math.round(links[links.length - 1].distance + flight - a1);
}
