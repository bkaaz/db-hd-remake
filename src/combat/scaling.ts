/**
 * How much a combo's Nth blow is worth — the soft half of the limits.
 *
 * The hard rules refuse things: rank refuses a reaction, the relaunch limit refuses
 * a lift. Scaling refuses nothing. It makes a long combo *worth* less than a
 * short one, so a fifteen-hit sequence is a display of skill rather than a round
 * won by touching somebody once.
 *
 * A curve rather than a budget on each move, deliberately (`docs/combat.md` §3):
 * there will be hundreds of moves and three curves, and a system that asks every
 * future move for a juggle cost is a system nobody finishes.
 *
 * Pure: a function of how many blows have already landed on the victim, and
 * nothing else. The count lives on the defender's `Combo`, which is the one
 * piece of state all of this hangs off.
 */

/** The first blow of a combo is always worth all of itself. */
const FULL = 1;

/** The curve's numbers, in per cent — what the balance tab tunes (`ui/tuning.ts`). */
export interface ScalingTuning {
  /** What each blow after the first takes off the next one's worth: gentle, so a long combo still pays (audit 2026-11-29, §8). */
  step: number;
  /**
   * The damage floor, so a long combo still costs the victim something: a blow
   * worth nothing still stops and holds him, and would extend a combo for free.
   */
  floor: number;
  /** A blow paid for in ki (`paid`) never falls below this: spending at a combo's end is worth it. */
  paidFloor: number;
  /**
   * The hitstun floor, far higher than the damage one because a person has to
   * *see* it: much less and the victim snaps back before the hurt pose reads.
   */
  hitstunFloor: number;
}

export const SCALING_TUNING: Readonly<ScalingTuning> = { step: 6, floor: 35, paidFloor: 60, hitstunFloor: 50 };

/** The one curve both scalings ride, differing only in how far they may fall. */
function curve(hits: number, floor: number, t: ScalingTuning): number {
  return Math.max(floor / 100, FULL - (t.step / 100) * Math.max(0, hits));
}

/**
 * What a blow is worth when `hits` have already landed since the victim last had
 * control. `hits` of 0 is the opener, and is worth all of itself.
 */
export function damageScale(hits: number, paid = false, t: ScalingTuning = SCALING_TUNING): number {
  return curve(hits, paid ? t.paidFloor : t.floor, t);
}

/** How long a blow holds, as a fraction, after `hits` have already landed. */
export function hitstunScale(hits: number, t: ScalingTuning = SCALING_TUNING): number {
  return curve(hits, t.hitstunFloor, t);
}

/**
 * What a blow is worth against a body before any combo touches it: `defence`
 * per cent off its damage (owner, 2026-11-29). Not the cartridge's rule, which
 * subtracts a number and so eats a light blow whole while a heavy one barely
 * notices — the faster rush is made of light blows.
 */
export function afterDefence(damage: number, defence: number): number {
  return Math.max(0, damage * (1 - defence / 100));
}

/**
 * A blow's damage after scaling, in whole health points.
 *
 * Rounded, and never below one: an attack that connects has to cost something,
 * or the last blows of a long combo become free and the counter becomes a lie.
 * A blow that was authored to cost nothing still costs nothing.
 */
export function scaledDamage(damage: number, hits: number, paid = false, t: ScalingTuning = SCALING_TUNING): number {
  if (damage <= 0) return 0;
  return Math.max(1, Math.round(damage * damageScale(hits, paid, t)));
}

/**
 * How many frames a blow holds its victim, after the combo it lands in has
 * shortened it — the half of scaling that changes a combo's *shape*.
 *
 * This is what ends a corner loop: every blow leaves the defender a frame or two
 * freer than the last, until the link the attacker relies on is simply not there
 * any more. The combo stops because it stopped working, which reads as a fighter
 * recovering rather than as a blow being refused.
 *
 * It shortens the knockback with it, deliberately: a ground reaction moves for
 * exactly as long as it holds, so the tenth blow of a combo shoves less than the
 * first. One number, one consequence — separating the two would mean a second
 * clock on the defender to say the same thing twice.
 */
export function scaledHitstun(frames: number, hits: number, t: ScalingTuning = SCALING_TUNING): number {
  if (frames <= 0) return 0;
  return Math.max(1, Math.round(frames * hitstunScale(hits, t)));
}
