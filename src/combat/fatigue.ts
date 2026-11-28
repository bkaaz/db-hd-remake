/**
 * Fatigue: a gauge of 100. Every hit counts the same — a blow, a throw, a
 * scene's last blow — and a blocked one does not count (owner, 2026-11-24):
 * simpler than the original's stun gauge (field `0x68`), where each blow takes
 * its own amount and the gauge refills by itself. Points rather than hits so a
 * counter can cost its own (owner, 2026-11-28).
 *
 * Full, it stays full until the next hit taken, which empties it: Burst
 * Limit's way, measured (`combat.md` §8). What that hit does to him is the
 * entity's (`onTired`), not this.
 */

/** The gauge full: the next hit spends him. */
export const FATIGUE_FULL = 100;
/** What a hit taken adds, unless tuned: fifty fill it, about Burst Limit's (owner, 2026-11-28; it was 5). */
export const PER_HIT = 2;

export class Fatigue {
  private points = 0;
  /** What a hit taken adds — the balance tab's. */
  perHit = PER_HIT;

  /** One more hit taken. */
  hit(): void {
    this.add(this.perHit);
  }

  /** `points` more, never past full. */
  add(points: number): void {
    this.points = Math.min(FATIGUE_FULL, this.points + points);
  }

  /** Full: nothing more goes in, and the next hit spends him. */
  get full(): boolean {
    return this.points >= FATIGUE_FULL;
  }

  /** Spent: from nothing again. */
  reset(): void {
    this.points = 0;
  }

  /** How full, 0..1 — what the HUD's line draws. */
  get fraction(): number {
    return this.points / FATIGUE_FULL;
  }
}
