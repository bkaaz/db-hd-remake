import { contact, impactPoint } from "../combat/hit";
import type { ShakeDef } from "../camera/shake";
import type { Entity } from "../entity/entity";
import type { Effects } from "../fx/effects";
import type { Way } from "../arena/ways";

/**
 * What happened, for whoever wants to say so out loud — the recording, and one
 * day a hit counter. Returned rather than swallowed because `exchangeBlows`
 * currently cannot tell whether anything occurred, which is a gap regardless of
 * who is reading.
 */
export interface BlowResult {
  /** The attacker's state, which is the move by name. */
  attack: string;
  damage: number;
  blocked: boolean;
  /** Met by the defender's counter: nothing landed. */
  countered?: boolean;
  /** The state the defender was in when it arrived. */
  took: string;
  /** Frames of white screen it asks for (`hitFlash`); none when blocked. */
  flash: number;
  /** The backdrop's shake it asks for (`hitShake`); none when blocked. */
  shake?: ShakeDef;
  /** The way it sends him to another arena (`sends`), when one lies there and it is not the KO. */
  sends?: Way;
}

/** What a landing blow needs besides the two bodies: a spark. Its noise is the defender's. */
export interface BlowContext {
  effects: Effects;
  /** Whether a blow that `sends` him that way has an arena to send him to (`arena/travel.ts`); none on the grid. */
  opens?: (way: Way, attacker: Entity, defender: Entity) => boolean;
}

/**
 * One attacker's active hit boxes against one defender's hurt boxes, and
 * everything a connection costs.
 *
 * Called once per direction per frame, so it must be cheap to ask and quiet
 * when nothing touches. On a connection the attack is spent — one swing lands
 * once, however many frames its box stays out.
 */
export function landBlow(
  attacker: Entity,
  defender: Entity,
  { effects, opens }: BlowContext,
): BlowResult | null {
  if (!attacker.canHit) return null;
  // a box in a drawing is not a blow: the original only arms one when a move asks,
  // and Gotenks's landing (b2) stands beside a body without touching it
  if (attacker.attackReaction === undefined && attacker.attackDamage === 0) return null;
  // Before anything is spent or spawned: an invulnerable defender is not hit
  // for nothing, they are **not hit**. The swing keeps its active frames and
  // may still land the moment they are touchable again — which is what makes
  // pressure on a wake-up a matter of timing rather than of holding a button.
  if (defender.invulnerable) return null;
  const boxes = attacker.boxes("hit");
  if (boxes.length === 0) return null;
  const where = contact(
    { boxes, at: attacker.placement },
    { boxes: defender.boxes("hurt"), at: defender.placement },
  );
  if (!where) return null;

  const attack = attacker.state;
  const took = defender.state;
  // a counter armed meets it: he is gone and nothing lands, the swing not spent (`combat/counter.ts`);
  // a shot's too, and he comes out behind the shooter (`Projectiles.update` stops the shooter)
  // not the combo break's blast: no counter meets it (owner, 2026-12-06)
  if (!attacker.breaksCombo && defender.counters()) {
    attacker.markCountered();
    // everyone stops as he vanishes, the screen dimming (owner, 2026-11-28)
    attacker.freeze(defender.counterPause);
    defender.freeze(defender.counterPause);
    return { attack, damage: 0, blocked: false, countered: true, took, flash: 0 };
  }
  // read before it is marked: one more hit of a blow already landed scales as that blow
  const again = attacker.swingLanded;
  attacker.markHit();
  // Before anything is applied: a blow turns the fighter taking it. Every
  // reaction's knockback is facing-relative and no airborne state keeps facing
  // current, so without this a fighter who crossed the opponent mid-jump is
  // thrown into the blow rather than away from it. It is also the genre's
  // answer — you take a hit facing whoever landed it.
  //
  // Which side that is depends on what hit you, and a projectile is the case
  // where position lies: fired point-blank, the bolt is already past the
  // victim's anchor when it connects, so reading its x turned the defender away
  // from the shooter and threw them *into* the shot (owner's recording,
  // 2026-08-25). What travels pushes the way it travels.
  //
  // Not an ultimate tanking it: a counter's blow from behind, or one from a
  // body that jumped over him, turned Gohan's and Cell's runs back onto the
  // one who dodged them (owner, 2026-12-06: too strong).
  if (!defender.meetsShots) {
    if (attacker.travels) defender.turnFrom(attacker.facing);
    else defender.turnToward(attacker.placement.x);
  }
  // A blow blocked in the guard costs nothing and only moves you; chip damage
  // there is a decision still open (`plan.md`). One a brace or an ultimate
  // holds off costs ki and half its damage, all of it with no ki (`braceToll`).
  // A blow that breaks guard lands as on an open body, but on an ultimate.
  // and an ultimate tanks even a blow that breaks guard: nothing stops it (owner, 2026-12-06)
  const blocked = defender.guarding && (!attacker.attackBreaksGuard || !!defender.meetsShots) && defender.guardHit(attacker.attackDamage);
  if (blocked) attacker.markBlocked();
  if (blocked) defender.wearGuard();
  // a guard holds the combo break's blast and slides out past its reach (owner, 2026-12-06); nothing pushes an ultimate
  const blast = attacker.blastAt;
  if (blocked && blast && !defender.meetsShots) defender.shoveOut(blast.x, blast.reach);
  // a shot that opens a scene takes him whole: no blow, no spark, no pause ($0F:C2FC)
  if (!blocked && attacker.opens) return { attack, damage: 0, blocked, took, flash: 0 };
  const noise = attacker.attackSounds;
  // the defender's side plays it, as the original's does ($0D:D1B7)
  defender.sound(blocked ? noise.block : noise.hit);
  // What the blow was worth, after the combo it lands in has scaled it — the
  // number the defender actually lost, which is the only one worth reporting.
  let dealt = 0;
  // one that sends him away costs nothing, as the original's journey does (recorded) —
  // unless it would empty his health, which is the KO and no journey ($0D:D687)
  const way = blocked ? undefined : attacker.attackSends;
  const away = way !== undefined && defender.health > attacker.attackDamage && (opens?.(way, attacker, defender) ?? false);
  if (!blocked) {
    attacker.landedOpen();
    // The reaction goes first, and the order matters: both scalings read how
    // many blows have landed *before* this one, and `hurtBy` is what adds this
    // one to the count. Hitting first would scale the opener as if it were the
    // second blow.
    defender.gotHit({
      reaction: attacker.attackReaction,
      relaunch: attacker.attackRelaunch,
      move: attacker.attackMove,
      hitstun: attacker.attackHitstun,
      burns: attacker.attackBurns,
      launches: attacker.attackLaunches,
      pushes: attacker.attackPushes,
      carry: attacker.attackCarry,
      opensChase: attacker.attackOpensChase,
      forces: attacker.attackForces,
      again,
    });
    if (!away) dealt = defender.hurtBy(attacker.attackDamage, again, attacker.attackPaid);
    // counted at no health too, where the KO switch is off and the fight goes on (owner,
    // 2026-11-28); the original skips it on a KO ($0F:B34E), which ends a round anyway
    defender.tire(dealt);
  }
  // A projectile that bursts does so at the middle of the overlap, a spark at
  // the deepest point of the blow — see impactPoint. Neither is where the
  // cartridge puts them (`combat.md`).
  const burst = attacker.attackBurst;
  const at = impactPoint(where, attacker.facing);
  if (burst) effects.spawn(burst, where.x + where.w / 2, where.y + where.h / 2);
  else {
    if (!blocked) attacker.lightHit(at.x, at.y);
    effects.spawn(blocked ? attacker.attackGuardFx : attacker.attackFx, at.x, at.y);
  }
  // Both sides pause, not just the one taking it: freezing only the defender
  // lets the attacker walk on through the moment of contact.
  const stop = attacker.attackHitstop;
  // a bolt waits out the pause with every bolt (Projectiles.update), as the
  // original's objects wait on $30B2; a hold of its own would only start
  // counting once that pause was over, and hold it twice as long
  // and a blow that catches pauses a frame into the state it leaves for, as the
  // original's does: the poses have changed by the time the pause shows them
  // nor does a combo break's blast hold him who bursts: his charge and its look play on as if it had missed (owner, 2026-12-07)
  if (attacker.attackCatches) attacker.pauseInNextState(stop);
  else if (!attacker.travels && !attacker.breaksCombo) attacker.freeze(stop);
  if (!blocked) defender.shoveBeforePause();
  defender.freeze(stop);
  const shake = blocked ? undefined : attacker.attackShake;
  return { attack, damage: dealt, blocked, took, flash: blocked ? 0 : attacker.attackFlash, ...(shake && { shake }), ...(away && { sends: way }) };
}
