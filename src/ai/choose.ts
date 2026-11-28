import type { AiSetup } from "./brain";
import { combo, route } from "./combo";
import { charge, gap, grab, guard, jumpIn, rush, special, sweep, wait, walk, type Plan } from "./plans";
import type { Random } from "./random";
import type { Sight } from "./sight";

/**
 * What the AI does when nothing is happening to it: one plan, by how far he
 * is, what it can pay for and how its setup weighs going in against waiting.
 * What it does when something happens — a blow coming, a hit taken, a body to
 * chase — is `brain.ts`'s.
 */

/** In reach of a rush's first blow, in world px. */
export const REACH = 56;
/** Beyond this he is far: walk in, shoot, charge, or wait. */
const FAR = 150;

/** Ki a forward or back special costs, and the ultimate (`combat.md`, The buttons). */
const SPECIAL_KI = 10;
const ULTIMATE_KI = 30;

export function choose(s: Sight, setup: AiSetup, r: Random): Plan {
  const a = setup.aggression / 100;
  const sp = setup.specials / 100;
  const d = gap(s);
  // nothing lands on a body on the floor, and one in flight is the chase's: wait for him
  if (s.foe.lying || s.foe.chaseable) return wait(r.between(6, 16));
  const ki = s.me.ki;
  const shoot = (): Plan =>
    special(
      r.pick([["fwd", ki >= SPECIAL_KI ? 3 : 0], ["back", ki >= SPECIAL_KI ? 1 : 0], ["down", ki >= ULTIMATE_KI ? 1 : 0], ["none", 1]] as const),
      r.chance(0.5) ? 0 : r.between(10, 50),
    );
  const c = setup.combos / 100;
  if (d < REACH)
    return r.pick<() => Plan>([
      [() => rush(r.between(1, 4), r.pick([["fwd", 1], ["back", 1], ["down", 1], ["smash", 1], ["none", 1]] as const)), a * (1 - c)],
      [() => combo(...route(r, ki)), a * c],
      [() => sweep(), a * 0.3],
      [() => grab(), a * 0.2],
      [() => guard(r.between(10, 30)), (setup.defence / 100) * 0.4],
      [() => wait(r.between(10, 30)), (1 - a) * 0.6],
      [() => walk("back off", "back", r.between(10, 30)), (1 - a) * 0.6],
    ])();
  const closer = () => walk("approach", "fwd", r.between(30, 90), (seen) => gap(seen) < REACH - 8);
  if (d < FAR)
    return r.pick<() => Plan>([
      [closer, 0.4 + a],
      [() => jumpIn(), a * 0.4],
      [shoot, sp * 0.3],
      [() => wait(r.between(10, 40)), 1 - a],
      [() => walk("retreat", "back", r.between(10, 30)), (1 - a) * 0.3],
    ])();
  return r.pick<() => Plan>([
    [closer, 0.5 + a],
    [shoot, sp],
    [() => charge(r.between(30, 90)), ki < ULTIMATE_KI ? 0.5 : 0],
    [() => wait(r.between(20, 60)), (1 - a) * 0.5],
  ])();
}
