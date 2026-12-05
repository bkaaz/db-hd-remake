/**
 * Shots that meet (owner, 2026-12-05, after Burst Limit's): two shots of
 * different fighters whose hit boxes touch stop dead and grind, a point of
 * strength off both at every step, until the weaker is gone; the stronger
 * flies on weaker, and lands for what it has left. Apart from `projectiles.ts`,
 * which moves and removes the bolts, because the rule is plain numbers.
 *
 * Rejected (owner, 2026-12-05): a shot meeting a melee blow — the shot lands
 * as ever; a guard's timing deflecting it; every shot landing as many hits as
 * its strength — a full one lands its one blow, a worn one less of it.
 */

/** Damage a point of strength is worth: a ki blast 1, a Kamehameha's levels 3, 4 and 5. */
const DAMAGE_PER_POINT = 16;
/** Frames between two points coming off, the first on the frame they touch (Burst Limit's 0.1 s). */
export const GRIND_EVERY = 6;

/** A shot's strength from the damage it deals; none for one that deals none. */
export function strengthOf(damage: number): number {
  return damage > 0 ? Math.max(1, Math.round(damage / DAMAGE_PER_POINT)) : 0;
}

/** What a shot worn to `left` of `full` deals of its `damage`. */
export function wornDamage(damage: number, left: number, full: number): number {
  return full > 0 && left < full ? Math.round((damage * left) / full) : damage;
}

/** The pairs grinding, each with the frames it has touched: one that stops touching starts afresh. */
export class Grinding<T> {
  private pairs = new Map<T, Map<T, number>>();

  /** One frame of `touching` pairs: the ones a point comes off this frame. */
  step(touching: readonly (readonly [T, T])[]): (readonly [T, T])[] {
    const next = new Map<T, Map<T, number>>();
    const due: (readonly [T, T])[] = [];
    for (const [a, b] of touching) {
      const was = this.pairs.get(a)?.get(b) ?? this.pairs.get(b)?.get(a);
      const frames = was === undefined ? 0 : was + 1;
      if (frames % GRIND_EVERY === 0) due.push([a, b]);
      if (!next.has(a)) next.set(a, new Map());
      next.get(a)!.set(b, frames);
    }
    this.pairs = next;
    return due;
  }
}
