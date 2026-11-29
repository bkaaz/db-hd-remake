/**
 * The hitstun a reeling fighter still has to sit out, as a share of what the
 * last blow gave him (audit 2026-11-29, §6): what the hitstun bar over his
 * head shows, the instrument for tuning cancel on hit.
 *
 * Kept apart from the drawing so it runs in Node. The whole is learnt from the
 * stun itself, as the clock rising: the entity keeps no number of what it was
 * given, and one more field there for a debug bar would be the wrong way round.
 */
export class HitstunLeft {
  private full = 0;
  private last = 0;

  /** One frame's hitstun left; its share of the whole, 0 when none. */
  follow(stun: number): number {
    if (stun > this.last) this.full = stun;
    this.last = stun;
    return stun > 0 && this.full > 0 ? stun / this.full : 0;
  }
}
