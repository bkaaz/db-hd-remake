import type { StateDef } from "../entity/states";

/**
 * The rush's rest: after its last blow no new A1 for a while (owner,
 * 2026-11-29), so a rush missed or blocked cannot go round again at once.
 * Everything else is free — a walk, a guard, a Smash — only the way into A1
 * asks `!rushRest`. Counted from leaving the state that says `restsRush`, so
 * a blow followed by its own landing (Goku's A6) rests from the landing's end.
 *
 * Pure: the entity calls `enter` on every state and `tick` on every live frame.
 */
export class RushRest {
  private left = 0;
  private leaving: number | undefined;

  /** A new state: the one before it starts the rest if it says so. */
  enter(def: StateDef): void {
    if (this.leaving !== undefined) this.left = this.leaving;
    this.leaving = def.restsRush;
  }

  /** One live frame — not a hit pause, which stops both fighters alike. */
  tick(): void {
    if (this.left > 0) this.left--;
  }

  get resting(): boolean {
    return this.left > 0;
  }
}
