/**
 * Shots that meet (owner, 2026-12-05, after Burst Limit's): two shots of
 * different fighters whose hit boxes touch grind, a point of strength off
 * both at every step, the stronger slowed into the weaker, which stands,
 * until the weaker is gone; the stronger flies on weaker, and lands for what it has
 * left. Apart from `projectiles.ts`,
 * which moves and removes the bolts, because the rule is plain numbers.
 *
 * A Smash's charge held, that blocks every blow where he stands, grinds a
 * shot on his body the same way, paying ki for each point; a move that meets
 * shots as a shot does too, and stops on one as strong (owner, 2026-12-05).
 *
 * Rejected (owner, 2026-12-05): a shot meeting a melee blow — the shot lands
 * as ever; a guard's timing deflecting it; every shot landing as many hits as
 * its strength — a full one lands its one blow, a worn one less of it; both
 * stopping dead while they grind, as Burst Limit's do — slowed reads better;
 * the weaker pushed back before the stronger, as it reached a fighter behind
 * it; two as strong grinding each other down.
 */

/** Damage a point of strength is worth: a ki blast 1, a Kamehameha's levels 3, 4 and 5. */
const DAMAGE_PER_POINT = 16;
/** Frames between two points coming off, the first on the frame they touch: 5 against 5 grind 0.67 s, as long as Burst Limit's (owner, 2026-12-05: its 6 was too quick on our fewer points). */
export const GRIND_EVERY = 10;

/** A shot's strength from the damage it deals; none for one that deals none. */
export function strengthOf(damage: number): number {
  return damage > 0 ? Math.max(1, Math.round(damage / DAMAGE_PER_POINT)) : 0;
}

/** What a shot worn to `left` of `full` deals of its `damage`. */
export function wornDamage(damage: number, left: number, full: number): number {
  return full > 0 && left < full ? Math.round((damage * left) / full) : damage;
}

/** Two shots' strengths after a step: a point off each, or nothing left of either when they are as strong — two equals burst at once — or the other gone whole against one that eats shots, at `Infinity` (owner, 2026-12-05). */
export function afterStep(first: number, second: number): [number, number] {
  if (first === second) return [0, 0];
  // one that eats shots, of no end of strength, takes the other whole and loses nothing (Freeza's Jubaku Ha)
  if (first === Infinity) return [first, 0];
  if (second === Infinity) return [0, second];
  return [first - 1, second - 1];
}

/** Ki a point of a shot costs one who braces, or meets shots in a move — and what a blocked blow costs a brace (`combat/smashCharge.ts`): one price (owner, 2026-12-06; rejected: 2 a point beside 5 a blow, and 5 for both). */
export const KI_A_POINT = 3;

/** A shot grinding on one who braces, a step: a point off it for `KI_A_POINT` of his ki. Null when he cannot pay, and it lands for what is left. */
export function bracedStep(ki: number, left: number): { ki: number; left: number } | null {
  return ki >= KI_A_POINT ? { ki: ki - KI_A_POINT, left: left - 1 } : null;
}

/**
 * A shot grinding on a move that meets shots as a shot of `strength`
 * (Freeza's Flaming Headbutt, owner 2026-12-05), a step: a weaker loses a
 * point for `KI_A_POINT` of his ki, as on a brace; one as strong is gone at
 * once, for the same, and the move `stops`. Null when he cannot pay.
 */
export function movedStep(ki: number, left: number, strength: number): { ki: number; left: number; stops: boolean } | null {
  const paid = bracedStep(ki, left);
  if (!paid) return null;
  return left >= strength ? { ki: paid.ki, left: 0, stops: true } : { ...paid, stops: false };
}

/**
 * Whether a shot went through a body between two frames, by how far ahead of
 * it the body was: a beam's head strikes on some frames only, and a body
 * flying at it passed it between them (Freeza's Flaming Headbutt).
 */
export function wentThrough(aheadBefore: number | undefined, aheadNow: number): boolean {
  return aheadBefore !== undefined && aheadBefore > 0 && aheadNow <= 0;
}

/** How fast the stronger of two grinding goes, of its own speed, into the other. */
export const SLOWED_TO = 0.25;

/** Which of two grinding goes on: 1 the first, -1 the second, 0 as strong, both standing. */
export function pusher(first: number, second: number): 1 | -1 | 0 {
  return first > second ? 1 : first < second ? -1 : 0;
}

/** A pair's grinding: frames since it began, the frame its next point falls due, frames it has not touched. */
interface Pair {
  frames: number;
  due: number;
  apart: number;
}

/**
 * The pairs grinding. A pair that stops touching for less than a step goes on
 * grinding where it was — a ball's box pulses, a beam's head strikes on some
 * frames only; longer apart, it is let go and starts afresh.
 */
export class Grinding<T> {
  private pairs = new Map<T, Map<T, Pair>>();

  /** `to` grinds on where `from` left off: a ball held, then thrown, is one ball. */
  handOver(from: T, to: T): void {
    const own = this.pairs.get(from);
    this.pairs.delete(from);
    if (own) this.pairs.set(to, own);
    for (const pairs of this.pairs.values()) {
      const pair = pairs.get(from);
      if (pair === undefined) continue;
      pairs.delete(from);
      pairs.set(to, pair);
    }
  }

  /** Every pair grinding, touching this frame or apart less than a step: a beam's head strikes only on some frames, and between them it would fly through. */
  grindingNow(): (readonly [T, T])[] {
    return [...this.pairs].flatMap(([a, pairs]) => [...pairs.keys()].map((b) => [a, b] as const));
  }

  /** One frame of `touching` pairs: the ones a point comes off this frame. */
  step(touching: readonly (readonly [T, T])[]): (readonly [T, T])[] {
    const due: (readonly [T, T])[] = [];
    const met = new Set<Pair>();
    for (const [a, b] of touching) {
      let pair = this.pairs.get(a)?.get(b) ?? this.pairs.get(b)?.get(a);
      if (!pair) {
        pair = { frames: -1, due: 0, apart: 0 };
        if (!this.pairs.has(a)) this.pairs.set(a, new Map());
        this.pairs.get(a)!.set(b, pair);
      }
      met.add(pair);
      pair.frames++;
      pair.apart = 0;
      if (pair.frames < pair.due) continue;
      due.push([a, b]);
      pair.due = pair.frames + GRIND_EVERY;
    }
    for (const [a, pairs] of this.pairs) {
      for (const [b, pair] of pairs) {
        if (met.has(pair)) continue;
        pair.frames++;
        if (++pair.apart >= GRIND_EVERY) pairs.delete(b);
      }
      if (pairs.size === 0) this.pairs.delete(a);
    }
    return due;
  }
}
