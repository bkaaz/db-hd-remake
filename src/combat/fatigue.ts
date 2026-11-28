/**
 * Fatigue: a gauge of 100. A hit taken counts, a blocked blow counts half, a
 * counter its own (owner, 2026-11-24/28): simpler than the original's stun
 * gauge (field `0x68`), where each blow takes its own amount. A guard that
 * only guards wears out — in place of a guard break, not yet there.
 *
 * It wears off by itself in a quiet moment: some seconds after the last hit,
 * block or counter, a point or so a second. Full, it stays full until the next
 * hit taken, which empties it: Burst Limit's way, measured (`combat.md` §8).
 * What that hit does to him is the entity's (`onTired`), not this.
 */

/** The gauge full: the next hit spends him. */
export const FATIGUE_FULL = 100;

/** The gauge's numbers the balance tab tunes (`ui/tuning.ts`). */
export interface FatigueTuning {
  /** What a hit taken adds. */
  perHit: number;
  /** What a blocked blow adds. */
  perBlock: number;
  /** What wears off a second, in a quiet moment. */
  drain: number;
  /** Seconds after the last hit, block or counter before it wears off. */
  quiet: number;
}

/** Fifty hits fill it, about Burst Limit's (owner, 2026-11-28; a hit was 5). */
export const FATIGUE_TUNING: Readonly<FatigueTuning> = { perHit: 2, perBlock: 1, drain: 1, quiet: 3 };

export class Fatigue {
  private points = 0;
  /** Frames since the last hit, block or counter. */
  private still = 0;
  tuning: FatigueTuning = { ...FATIGUE_TUNING };

  /** One more hit taken. */
  hit(): void {
    this.add(this.tuning.perHit);
  }

  /** One more blow blocked. */
  block(): void {
    this.add(this.tuning.perBlock);
  }

  /** `points` more, never past full; the quiet starts again. */
  add(points: number): void {
    this.points = Math.min(FATIGUE_FULL, this.points + points);
    this.still = 0;
  }

  /** One frame of the fight: once quiet long enough, some of it wears off — never off a full gauge, which waits for its hit. */
  rest(): void {
    if (++this.still <= this.tuning.quiet * 60 || this.full) return;
    this.points = Math.max(0, this.points - this.tuning.drain / 60);
  }

  /** Full: nothing more goes in, and the next hit spends him. */
  get full(): boolean {
    return this.points >= FATIGUE_FULL;
  }

  /** Spent: from nothing again. */
  reset(): void {
    this.points = 0;
    this.still = 0;
  }

  /** How full, 0..1 — what the HUD's line draws. */
  get fraction(): number {
    return this.points / FATIGUE_FULL;
  }
}
