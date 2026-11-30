import type { StateDef } from "../entity/states";

/**
 * A special out of a combo — forward or back + Ki, not the ultimate — holds
 * him (owner, 2026-11-30): begun off a blow
 * that landed while he still reels, he is held still on a share of its
 * start-up's frames (`holds`), his hitstun running that much slower, so one
 * pressed early may join the combo. Half, not all, and no dimmed screen: RB's
 * charge at once, paid with a bar, is the sure way (owner, 2026-11-30). Out
 * of neutral it is not begun: a special there is to be seen coming.
 *
 * It ends as the shot leaves (a state that `fires`), as the attacker holds
 * on past the start-up into his charge's next state (time runs again, his
 * hitstun with it: a longer charge is a risk), or as he leaves the special
 * any other way. `LONGEST` is a floor under every mistake in a move's data.
 *
 * Pure: the entity calls `begin`, `enter` on every state and `tick` on every
 * frame, and reads `on`.
 */

/** Frames it can last at most, whatever the move does. */
export const LONGEST = 60;
/** The share of its frames he is held on, in per cent — the balance tab's. */
export const FLASH_HOLD = 50;

export class SuperFlash {
  private frames = -1;
  private first = false;
  /** Per cent carried from frame to frame, so a share of them hold, evenly. */
  private owed = 0;

  /** Begun and not over: his start-up holds the opponent (`holds`). */
  get on(): boolean {
    return this.frames >= 0;
  }

  /** A special paid in ki, begun off a blow while he reels. */
  begin(): void {
    this.frames = 0;
    this.first = true;
    this.owed = 0;
  }

  /** Whether he is held still this frame, `share` per cent of them: at 50, every other one. */
  holds(share: number): boolean {
    if (!this.on) return false;
    this.owed += share;
    if (this.owed < 100) return false;
    this.owed -= 100;
    return true;
  }

  /** He entered `def`; false when that ends it. */
  enter(def: StateDef): boolean {
    if (!this.on) return false;
    // the special's own first state, begun with it
    if (this.first) return !(this.first = false);
    // the shot out, a charge held on into its next state, a blow taken, or out of the special
    const ends = !!def.fires || !!def.charging || !!def.rank || !(def.ball || def.cost);
    if (ends) this.frames = -1;
    return !ends;
  }

  /** One frame; false when it ran out. */
  tick(): boolean {
    if (!this.on) return false;
    if (++this.frames < LONGEST) return true;
    this.frames = -1;
    return false;
  }
}
