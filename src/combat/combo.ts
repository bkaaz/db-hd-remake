import { SCALING_TUNING, scaledDamage, scaledHitstun, type ScalingTuning } from "./scaling";

/**
 * The combo being done **to** one fighter: how many blows have landed since
 * they last had control of themselves, and what those blows cost.
 *
 * It lives on the defender rather than the attacker because that is where the
 * question is asked. "How long have I been helpless" is a fact about the body
 * taking the beating, and it stays true if the attacker is replaced mid-combo,
 * or if the blows come from a projectile nobody is holding.
 *
 * **Control is rank 0.** A reaction has a rank — flinch, stagger, knockdown,
 * on the floor — and everything else has none. So "recovered" needs no separate
 * signal and no timer: entering any state that is not a reaction *is* the reset,
 * which means the counter cannot drift out of step with what the fighter is
 * actually doing.
 *
 * The three scalings of `docs/combat.md` §3 — damage, hitstun and launch —
 * hang off this one number, and the HUD's hit counter shows it: a counter
 * invented twice is a counter that disagrees with itself.
 *
 * Pure: no PixiJS, no entities, no clock.
 */
/**
 * How many times one fighter may be lifted **again** in a single combo.
 *
 * Two, on top of the blow that opened the combo: a launcher starts it, one more
 * keeps it going and one more ends it, and the next cannot start it over. It
 * lives here rather than in an entity's attributes because it is a rule of the
 * fight, not a property of a body: a juggle limit one fighter could opt out of
 * is not a limit.
 */
export const RELAUNCH_LIMIT = 2;

export class Combo {
  /**
   * `limited` false switches off all three of our combo rules — damage and
   * hitstun scaling and the relaunch budget — for a fighter ported from the
   * cartridge, which has none of them, until the fight is reworked (plan.md).
   */
  constructor(private readonly limited = true) {}

  /** The curve's numbers: the code's, or the balance tab's. */
  tuning: ScalingTuning = { ...SCALING_TUNING };

  private count = 0;
  /** Hits that cost something: what the HUD's counter shows (`shownHits`). */
  private costly = 0;
  /** Blows, where `count` is hits: a blow of several hits (`rehit`) is one, and scales once. */
  private struck = 0;
  private total = 0;
  private relaunches = 0;
  /** The move whose lift was counted last: its later hits lift without spending (`relaunch`). */
  private liftedBy: object | null = null;
  /** Severity of the state the fighter is in — 0 while they have control. */
  private rank = 0;
  /** The reactions taken once a combo (`oncePerCombo`) this combo has given him. */
  private readonly given = new Set<string>();

  /** Whether this combo has already given him `reaction`. */
  gave(reaction: string): boolean {
    return this.given.has(reaction);
  }

  /** He took `reaction`, a reaction taken once a combo. */
  give(reaction: string): void {
    this.given.add(reaction);
  }

  /** Blows landed since the fighter last had control. */
  get hits(): number {
    return this.count;
  }

  /**
   * The hits the HUD's counter shows: only those that cost health — a grab
   * that opens an ultimate's scene lands for nothing and is no hit to count
   * (owner, 2026-12-06). `hits` counts them all: the AI and the log read it.
   */
  get shownHits(): number {
    return this.costly;
  }

  /** What those blows have cost in health. */
  get damage(): number {
    return this.total;
  }

  /** Times this fighter has been lifted *again* since they last had control. */
  get lifts(): number {
    return this.relaunches;
  }

  /**
   * Whether another blow may still lift or floor this fighter in this combo.
   *
   * The hard limit scaling cannot give: a fourth uppercut can be made weak by a
   * curve, never impossible, and an uppercut that relaunches a body it already
   * knocked down loops forever. Past the limit such a blow still hits and still
   * hurts — it simply does not lift, so the victim keeps falling on the arc
   * they were already on and the exchange ends itself.
   *
   * **Only a *re*-launch is limited.** A blow landing on somebody who has
   * control of themselves is how a combo starts, and refusing that would mean
   * the opener could be eaten by a budget it had no part in spending. Rank 0 is
   * exactly "this fighter is their own", which is the same fact the reset uses.
   */
  get canRelaunch(): boolean {
    return !this.limited || this.rank === 0 || this.relaunches < RELAUNCH_LIMIT;
  }

  /** `canRelaunch`, or a later hit of the `move` already counted: a move lifts to its end (owner, 2026-12-03). */
  mayLift(move?: object): boolean {
    return this.canRelaunch || (move !== undefined && move === this.liftedBy);
  }

  /**
   * Blows before this one, which is what scaling counts: hits would scale a
   * blow of three hits three times (owner, 2026-11-29). `again` is a later hit
   * of a blow already counted, worth what its first hit was.
   */
  private before(again: boolean): number {
    return again ? Math.max(0, this.struck - 1) : this.struck;
  }

  /** What the next hit's damage is worth after the combo so far has scaled it; `paid`, a blow paid in ki, has a floor of its own. */
  worth(damage: number, again = false, paid = false): number {
    return this.limited ? scaledDamage(damage, this.before(again), paid, this.tuning) : damage;
  }

  /** How long the next hit holds its victim after the combo so far has shortened it. */
  hold(hitstun: number, again = false): number {
    return this.limited ? scaledHitstun(hitstun, this.before(again), this.tuning) : hitstun;
  }

  /**
   * A hit landed on this fighter — `again`, one more of a blow already landed.
   * `steps` false, a blow that takes no step of the scaling: the stun, so the
   * combo it opens starts where this one stood (owner, 2026-11-29).
   * Blocked blows are not combo hits.
   */
  hit(damage: number, again = false, steps = true): void {
    this.count++;
    if (damage > 0) this.costly++;
    if (!again && steps) this.struck++;
    this.total += damage;
  }

  /**
   * A blow lifted or floored this fighter. Spends from the budget only when it
   * was a *re*-launch — one landing on a fighter who was already helpless —
   * and once a `move`: the hits a move goes on to by itself count as its
   * first, as scaling counts blows, not hits (Vegetto's back + S, four hits
   * up, lost the third to the budget).
   *
   * Called before the reaction is entered, so the rank it reads is the state
   * the blow arrived in. Counted only when the reaction was actually entered
   * either: one that rank refused changed nothing, so it has no business
   * spending anything.
   */
  relaunch(move?: object): void {
    if (this.rank > 0 && (move === undefined || move !== this.liftedBy)) this.relaunches++;
    this.liftedBy = move ?? null;
  }

  /**
   * The fighter entered a state of this severity. Rank 0 is anything that is
   * not a reaction — standing, walking, attacking — and means they are theirs
   * again, so the combo is over.
   */
  enter(rank: number): void {
    this.rank = rank;
    if (rank === 0) {
      this.count = 0;
      this.costly = 0;
      this.struck = 0;
      this.total = 0;
      this.relaunches = 0;
      this.liftedBy = null;
      this.given.clear();
    }
  }
}
