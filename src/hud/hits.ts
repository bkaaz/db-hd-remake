/**
 * What the hit counter shows: a combo from its first hit, and the last one it
 * showed for a second after it ends — the combo itself is gone the moment the
 * victim is his own again (`combat/combo.ts`). Kept apart from the drawing so
 * the timing can be tested.
 */

export interface Shown {
  hits: number;
  damage: number;
  /** Game frames since its last hit landed: the drawing pops and bumps on a fresh one. */
  since: number;
}

/** A combo is shown from this many hits: from the first (owner, 2026-12-06; it was the second). */
export const FROM_HITS = 1;
/** The word beside the count: one HIT, else HITS (owner, 2026-12-06). */
export function hitsWord(hits: number): string {
  return hits === 1 ? "HIT" : "HITS";
}

/** Frames it stays after the combo ends. */
export const HOLD = 60;

export class HitCounter {
  private last: Shown | null = null;
  private left = 0;

  /** One game frame, with the combo as it stands: the hits landed and what they cost. */
  tick(hits: number, damage: number): void {
    if (hits >= FROM_HITS) {
      const since = hits === this.last?.hits ? this.last.since + 1 : 0;
      this.last = { hits, damage, since };
      this.left = HOLD;
    } else if (this.left > 0) {
      this.left--;
      if (this.last) this.last = { ...this.last, since: this.last.since + 1 };
    }
    else this.last = null;
  }

  get shown(): Shown | null {
    return this.last;
  }
}
