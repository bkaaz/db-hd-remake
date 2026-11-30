import type { StateDef } from "../entity/states";

/**
 * The rest after an attack: after a blow of the rush no new rush, after a
 * Smash not that Smash again, for a while (owner, 2026-11-29/30) — any other
 * attack follows at once. Everything else is free — a walk, a guard, a chase
 * — only the ways into an attack ask, each after itself (`!resting:<name>`). Counted from leaving the state that says
 * `rests`, so a blow followed by its own landing rests from the landing's end.
 *
 * Pure: the entity calls `enter` on every state and `tick` on every live frame.
 */
export class AttackRest {
  private left = 0;
  private after: string | undefined;
  private leaving: StateDef | undefined;

  /** A new state: the one before it starts the rest if it says so. */
  enter(def: StateDef): void {
    if (this.leaving?.rests !== undefined) [this.left, this.after] = [this.leaving.rests, this.leaving.restsAs];
    this.leaving = def;
  }

  /** One live frame — not a hit pause, which stops both fighters alike. */
  tick(): void {
    if (this.left > 0) this.left--;
  }

  get resting(): boolean {
    return this.left > 0;
  }

  /** The attack it rests after, while it does (`restsAs`). */
  get from(): string | undefined {
    return this.resting ? this.after : undefined;
  }
}
