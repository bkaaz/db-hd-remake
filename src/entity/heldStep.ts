/** Whether a state keeps its animation on a step past that step's time: `holdStep`, for good or until `holdFrames`. Pure. */

import type { StateDef } from "./states";

/** `landed`: his blow has connected — a drive that stops on contact holds its pose no longer (Mr. Buu's S1 from close in, owner 2026-12-05). */
export function staysOnStep(def: StateDef | undefined, step: number, elapsed: number, landed = false): boolean {
  if (def?.holdStep !== step) return false;
  if (landed && def.stopsOnContact === true) return false;
  return def.holdFrames === undefined || elapsed < def.holdFrames;
}

/** The step shown next while `held` holds its step: the first of the steps it plays over (`holdFrom`), or the held one. */
export function heldTurn(def: Pick<StateDef, "holdStep" | "holdFrom">, step: number): number {
  return def.holdFrom !== undefined && def.holdFrom < step ? def.holdFrom : step;
}

/**
 * Frames a state plays its animation before it ends, its held step counted
 * to `holdFrames`: what a blow's recovery really is once a hold lengthens it.
 * Infinity for a step held for good.
 */
export function playedFrames(def: Pick<StateDef, "holdStep" | "holdFrames"> | undefined, steps: readonly { dur: number }[]): number {
  let total = 0;
  steps.forEach((s, i) => {
    total += s.dur;
    if (def?.holdStep === i) total = def.holdFrames === undefined ? Infinity : Math.max(total, def.holdFrames);
  });
  return total;
}
