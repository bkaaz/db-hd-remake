/** Whether a state keeps its animation on a step past that step's time: `holdStep`, for good or until `holdFrames`. Pure. */

import type { StateDef } from "./states";

export function staysOnStep(def: StateDef | undefined, step: number, elapsed: number): boolean {
  if (def?.holdStep !== step) return false;
  return def.holdFrames === undefined || elapsed < def.holdFrames;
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
