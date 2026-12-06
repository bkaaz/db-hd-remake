/**
 * The animation a body in the air turns to just before the ground: `fallAnim`
 * — thrown upright, landing flat — and none before it, his state's own
 * playing on. Kept once turned to, through the touchdown: only a blow,
 * entering the state again, plays the flight's.
 *
 * Not at the apex, nor at `nearGround` (the landing cue, 50 px): a rush lifts
 * a juggled body a little with every blow, and between two he tipped over
 * and was stood up by the next — Vegetto from the apex, Mr. Buu, juggled low,
 * from the cue (owner, 2026-12-06). Pure.
 */

import type { StateDef } from "./states";

/** Sprite px above the ground under which he turns to it. */
export const LANDING_POSE_HEIGHT = 16;

/** `height`: sprite px above the ground, while he falls; none while he rises or stands. */
export function landingPose(def: Pick<StateDef, "fallAnim"> | undefined, height: number | undefined): string | undefined {
  return height !== undefined && height <= LANDING_POSE_HEIGHT ? def?.fallAnim : undefined;
}
