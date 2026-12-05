import type { StateDef, Transition } from "../entity/states";

/**
 * A blow thrown off the floor: the hop that takes him up on it and the way he
 * comes down. Shared by a charged Smash's (`smashCharge.ts`, Cell's S3) and a
 * rush blow's (`rushSlots.ts`, Piccolo's A6), so both land as a jump does.
 *
 * Pure: plain data in and out.
 */

/** A hop on the blow: `rise` up each level (one for a blow without levels), `ahead` forward. */
export interface Hop {
  rise: readonly number[];
  ahead: number;
}

/** Frames between the dust's puffs. */
export const DUST_EVERY = 4;

/** Off the floor on frame `start` of the state, `rise[level]` up: a puff of dust as he leaves it. */
export function hopFrom(hop: Hop, level: number, start: number): Pick<StateDef, "air" | "trail"> {
  return {
    air: [[start, { vx: hop.ahead, vy: -hop.rise[level], gravity: "own" }]],
    trail: { fx: "dust", every: DUST_EVERY, from: start, to: start + 1 },
  };
}

/**
 * `ways` as a blow off the floor takes them: his landing where he touches it,
 * the fall where the blow ends above it (Cell's S3, owner 2026-12-04). Made
 * again over its own result it changes nothing.
 */
export function landing(ways: Transition[]): Transition[] {
  const rest = ways.filter((t) => !(t.when === "landed" && t.to === "land"));
  return [{ when: "landed", to: "land" }, ...rest.map((t) => (t.when === "animEnd" && t.to === "idle" ? { ...t, to: "jump_fall" } : t))];
}
