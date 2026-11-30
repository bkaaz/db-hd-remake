import { RUSH_DAMAGE } from "./rushSlots";

/**
 * Ki from playing, beside the charge (owner, 2026-11-28; `combat.md`, The
 * buttons): a slow refill by itself — a bar in ten seconds, the charge twelve
 * times faster — and a rush blow that lands pays its attacker, so attacking is
 * how a special after a rush is paid for: by its damage before the combo
 * scales it (owner, 2026-11-29), so a rush of six light blows pays what one
 * of four heavier ones does, and a long combo does not stop paying. Nothing else that lands pays: a
 * chase or a counter that paid would pay for itself. The entity spends them;
 * the balance tab tunes them.
 */

/** Ki a second, by himself. */
export const KI_REGEN = 1;
/** Ki a whole rush that lands on an open body pays him (`isRushBlow`), each blow its share of `RUSH_DAMAGE`. */
export const KI_PER_RUSH = 18;

/** What a rush blow of `damage`, before scaling, pays when a whole rush pays `perRush`: its share. */
export function rushKi(damage: number, perRush: number): number {
  return (damage * perRush) / RUSH_DAMAGE;
}
