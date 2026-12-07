import { describe, expect, it, vi } from "vitest";
import type { Entity } from "../entity/entity";
import { landBlow, type BlowContext } from "./blow";

/**
 * `landBlow` names an `Entity` only as a type — at run time it reaches for two
 * pure functions and nothing else — so the whole of it runs in Node against two
 * stand-ins. That is worth knowing: this is the file where "what a connection
 * costs" is decided, and until now none of it could be checked without a
 * browser.
 *
 * The stand-ins answer only what a blow asks. Anything a test does not care
 * about is a spy, so a rule that starts asking a new question fails here loudly
 * rather than passing on a default.
 */

/** One body, standing at the origin, with a box of `type` covering 0..10. */
function body(type: "hit" | "hurt", extra: Partial<Entity> = {}): Entity {
  const stub = {
    canHit: true,
    invulnerable: false,
    guarding: false,
    facing: 1 as const,
    state: "idle",
    placement: { x: 0, y: 0, facing: 1 as const, scale: 1 },
    boxes: (want: string) => (want === type ? [{ type, x: 0, y: -10, w: 10, h: 10 }] : []),
    attackDamage: 7,
    swingLanded: false,
    attackPaid: false,
    health: 100,
    attackHitstop: 6,
    attackReaction: "hurt",
    attackRelaunch: false,
    attackBreaksGuard: false,
    attackPushes: undefined,
    attackCarry: undefined,
    attackHitstun: 12,
    attackFx: "spark_1",
    attackGuardFx: "guard_spark",
    attackFlash: 0,
    attackBurst: undefined,
    attackBurns: false,
    attackSounds: { hit: "hit_1", block: "block_1" },
    markHit: vi.fn(),
    landedOpen: vi.fn(),
    markBlocked: vi.fn(),
    markCountered: vi.fn(),
    lightHit: vi.fn(),
    travels: false,
    turnToward: vi.fn(),
    turnFrom: vi.fn(),
    // Scaled by the combo it lands in, so it is rarely what was asked for.
    hurtBy: vi.fn(() => 5),
    gotHit: vi.fn(),
    tire: vi.fn(),
    wearGuard: vi.fn(),
    guardHit: vi.fn(() => true),
    counters: vi.fn(() => false),
    freeze: vi.fn(),
    shoveBeforePause: vi.fn(),
    sound: vi.fn(),
    ...extra,
  };
  return stub as unknown as Entity;
}

const context = (): BlowContext =>
  ({ effects: { spawn: vi.fn() } }) as unknown as BlowContext;

describe("landBlow", () => {
  it("hands the defender the shove the attack gives his reaction in place of its own", () => {
    const defender = body("hurt");
    landBlow(body("hit", { attackPushes: -0.5 } as Partial<Entity>), defender, context());
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ pushes: -0.5 }));
  });

  it("hands the defender the attacker's flight when his blow takes him along", () => {
    const defender = body("hurt");
    const carry = { vx: 2, vy: -10, gravity: 0.469 };
    landBlow(body("hit", { attackCarry: carry } as Partial<Entity>), defender, context());
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ carry }));
  });

  it("lands a blow that breaks guard on a guarding body as on an open one", () => {
    const breaker = body("hit", { attackBreaksGuard: true } as Partial<Entity>);
    const guarding = body("hurt", { guarding: true });
    const result = landBlow(breaker, guarding, context());
    expect(result?.blocked).toBe(false);
    expect(guarding.guardHit).not.toHaveBeenCalled();
    expect(guarding.gotHit).toHaveBeenCalled();
  });

  it("freezes the defender but not a bolt, which waits out the pause with every bolt", () => {
    const bolt = body("hit", { travels: true, facing: 1 });
    const defender = body("hurt");
    landBlow(bolt, defender, context());
    expect(bolt.freeze).not.toHaveBeenCalled();
    expect(defender.freeze).toHaveBeenCalled();
  });

  it("turns the defender away from a bolt's heading, not away from the bolt", () => {
    // Fired point-blank, a bolt is past the victim's anchor by the time it
    // connects; turning them toward it would face them away from the shooter,
    // and knockback is facing-relative, so they would be thrown into the shot.
    const bolt = body("hit", { travels: true, facing: 1, placement: { x: 8, y: 0, facing: 1, scale: 1 } });
    const defender = body("hurt");
    landBlow(bolt, defender, context());
    expect(defender.turnFrom).toHaveBeenCalledWith(1);
    expect(defender.turnToward).not.toHaveBeenCalled();
  });

  it("gives a first step of shove before the pause on a landed blow, none on a blocked one", () => {
    const hit = body("hurt");
    landBlow(body("hit"), hit, context());
    expect(hit.shoveBeforePause).toHaveBeenCalledOnce();
    const guarding = body("hurt", { guarding: true });
    landBlow(body("hit"), guarding, context());
    expect(guarding.shoveBeforePause).not.toHaveBeenCalled();
  });

  it("tires the defender, at no health too, but not when he blocks it", () => {
    const hit = body("hurt");
    landBlow(body("hit"), hit, context());
    expect(hit.tire).toHaveBeenCalledOnce();
    const guarding = body("hurt", { guarding: true });
    landBlow(body("hit"), guarding, context());
    expect(guarding.tire).not.toHaveBeenCalled();
    // a blow blocked wears his guard instead
    expect(guarding.wearGuard).toHaveBeenCalledOnce();
    expect(hit.wearGuard).not.toHaveBeenCalled();
    // the KO switch off, the fight goes on, and so does his fatigue (owner, 2026-11-28)
    const out = body("hurt", { health: 0 });
    landBlow(body("hit"), out, context());
    expect(out.tire).toHaveBeenCalledOnce();
  });

  it("lands no shot on a defender whose counter meets it either", () => {
    const bolt = body("hit", { travels: true, facing: 1 });
    const defender = body("hurt", { counters: vi.fn(() => true), counterPause: 20 } as Partial<Entity>);
    expect(landBlow(bolt, defender, context())).toMatchObject({ countered: true, damage: 0 });
    expect(defender.hurtBy).not.toHaveBeenCalled();
  });

  it("tells the attacker his blow landed open, for its ki, and not when it was blocked", () => {
    const open = body("hit");
    landBlow(open, body("hurt"), context());
    expect(open.landedOpen).toHaveBeenCalled();
    const blocked = body("hit");
    landBlow(blocked, body("hurt", { guarding: true }), context());
    expect(blocked.landedOpen).not.toHaveBeenCalled();
  });

  it("lands nothing on a defender whose counter meets it, the swing not spent", () => {
    const attacker = body("hit");
    const defender = body("hurt", { counters: vi.fn(() => true), counterPause: 12 } as Partial<Entity>);
    expect(landBlow(attacker, defender, context())).toMatchObject({ countered: true, damage: 0, blocked: false });
    // both stop for the counter's pause
    expect(attacker.freeze).toHaveBeenCalledWith(12);
    expect(defender.freeze).toHaveBeenCalledWith(12);
    expect(attacker.markHit).not.toHaveBeenCalled();
    expect(attacker.markCountered).toHaveBeenCalled();
    expect(defender.gotHit).not.toHaveBeenCalled();
    expect(defender.hurtBy).not.toHaveBeenCalled();
  });

  it("tanks a blow that breaks guard in an ultimate, and turns him neither way", () => {
    const breaker = body("hit", { attackBreaksGuard: true, placement: { x: 8, y: 0, facing: -1, scale: 1 } } as Partial<Entity>);
    const ultimate = body("hurt", { guarding: true, meetsShots: true } as Partial<Entity>);
    const result = landBlow(breaker, ultimate, context());
    expect(result?.blocked).toBe(true);
    expect(ultimate.gotHit).not.toHaveBeenCalled();
    expect(ultimate.turnToward).not.toHaveBeenCalled();
    expect(ultimate.turnFrom).not.toHaveBeenCalled();
  });

  it("meets no counter with the combo break's blast", () => {
    const defender = body("hurt", { counters: vi.fn(() => true) });
    const result = landBlow(body("hit", { breaksCombo: true } as Partial<Entity>), defender, context());
    expect(defender.counters).not.toHaveBeenCalled();
    expect(result?.countered).toBeUndefined();
    expect(defender.gotHit).toHaveBeenCalled();
  });

  it("holds the one it lands on in the pause, not him who bursts", () => {
    const burster = body("hit", { breaksCombo: true } as Partial<Entity>);
    const struck = body("hurt");
    landBlow(burster, struck, context());
    expect(burster.freeze).not.toHaveBeenCalled();
    expect(struck.freeze).toHaveBeenCalled();
  });

  it("slides a guard that holds the blast out past its reach — not an ultimate tanking it, nor for another blow", () => {
    const guarding = body("hurt", { guarding: true, shoveOut: vi.fn() } as Partial<Entity>);
    const blast = { blastAt: { x: 10, reach: 140 } };
    landBlow(body("hit", blast as Partial<Entity>), guarding, context());
    expect(guarding.shoveOut).toHaveBeenCalledWith(10, 140);

    const other = body("hurt", { guarding: true, shoveOut: vi.fn() } as Partial<Entity>);
    landBlow(body("hit"), other, context());
    expect(other.shoveOut).not.toHaveBeenCalled();

    const ultimate = body("hurt", { guarding: true, meetsShots: true, shoveOut: vi.fn() } as Partial<Entity>);
    landBlow(body("hit", blast as Partial<Entity>), ultimate, context());
    expect(ultimate.shoveOut).not.toHaveBeenCalled();
  });

  it("turns the defender to face whoever landed the blow", () => {
    // The bug this stops: knockback is facing-relative and no airborne state
    // recomputes facing, so a fighter hit after crossing the opponent used to
    // be thrown into the blow. The turn has to happen for a blocked blow too —
    // `guard_hit` pushes along the same axis.
    // The defender stands at 0; both attackers have to be close enough to
    // connect, or landBlow returns before anything is applied.
    const fromRight = body("hit", { placement: { x: 8, y: 0, facing: -1, scale: 1 } });
    const defender = body("hurt");
    landBlow(fromRight, defender, context());
    expect(defender.turnToward).toHaveBeenCalledWith(8);

    const blocking = body("hurt", { guarding: true });
    const fromLeft = body("hit", { placement: { x: -8, y: 0, facing: 1, scale: 1 } });
    landBlow(fromLeft, blocking, context());
    expect(blocking.turnToward).toHaveBeenCalledWith(-8);
  });


  it("asks for the white screen and passes the fire on, unless it is blocked", () => {
    const beam = body("hit", { attackFlash: 16, attackBurns: true } as Partial<Entity>);
    const defender = body("hurt");
    expect(landBlow(beam, defender, context())?.flash).toBe(16);
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ burns: true }));
    const guard = body("hurt", { guarding: true });
    expect(landBlow(beam, guard, context())?.flash).toBe(0);
  });

  describe("a blow that sends him to another arena", () => {
    const sender = () => body("hit", { attackSends: "side" } as Partial<Entity>);
    const open = (): BlowContext => ({ ...context(), opens: () => true });

    it("costs him nothing and says where, when a way lies open", () => {
      const defender = body("hurt", { health: 400 } as Partial<Entity>);
      const result = landBlow(sender(), defender, open());
      expect(result?.sends).toBe("side");
      expect(defender.hurtBy).not.toHaveBeenCalled();
      expect(defender.gotHit).toHaveBeenCalled();
    });

    it("is only its blow where the way is closed", () => {
      const defender = body("hurt", { health: 400 } as Partial<Entity>);
      const result = landBlow(sender(), defender, { ...context(), opens: () => false });
      expect(result?.sends).toBeUndefined();
      expect(defender.hurtBy).toHaveBeenCalled();
    });

    it("is the KO and no journey when it empties his health", () => {
      const defender = body("hurt", { health: 7 } as Partial<Entity>);
      const result = landBlow(sender(), defender, open());
      expect(result?.sends).toBeUndefined();
      expect(defender.hurtBy).toHaveBeenCalled();
    });

    it("sends nobody it is blocked by", () => {
      const result = landBlow(sender(), body("hurt", { guarding: true, health: 400 } as Partial<Entity>), open());
      expect(result?.sends).toBeUndefined();
    });
  });

  it("puts a projectile's burst at the middle of the overlap, in place of its spark", () => {
    const bolt = body("hit", { attackBurst: "burst_l" } as Partial<Entity>);
    const ctx = context();
    landBlow(bolt, body("hurt"), ctx);
    // both boxes cover 0..10 x -10..0 at the origin: the middle is (5, -5)
    expect(ctx.effects.spawn).toHaveBeenCalledWith("burst_l", 5, -5);
    expect(ctx.effects.spawn).toHaveBeenCalledTimes(1);
  });

  it("leaves the guard spark for a blocked blow and the hit spark for a landed one", () => {
    const landed = context();
    landBlow(body("hit"), body("hurt"), landed);
    expect(landed.effects.spawn).toHaveBeenCalledWith("spark_1", expect.any(Number), expect.any(Number));
    const blocked = context();
    landBlow(body("hit"), body("hurt", { guarding: true }), blocked);
    expect(blocked.effects.spawn).toHaveBeenCalledWith("guard_spark", expect.any(Number), expect.any(Number));
  });

  it("pauses the attacker of a blow that catches in its next state, the defender at once", () => {
    const attacker = body("hit", { attackCatches: true, pauseInNextState: vi.fn() });
    const defender = body("hurt");
    landBlow(attacker, defender, context());
    expect(attacker.pauseInNextState).toHaveBeenCalledWith(6);
    expect(attacker.freeze).not.toHaveBeenCalled();
    expect(defender.freeze).toHaveBeenCalledWith(6);
  });

  it("lights a landed blow, not a blocked one", () => {
    const landed = body("hit");
    landBlow(landed, body("hurt"), context());
    expect(landed.lightHit).toHaveBeenCalledOnce();
    const blocked = body("hit");
    landBlow(blocked, body("hurt", { guarding: true }), context());
    expect(blocked.lightHit).not.toHaveBeenCalled();
  });

  it("connects when a hit box reaches a hurt box", () => {
    const attacker = body("hit");
    const defender = body("hurt");
    const result = landBlow(attacker, defender, context());
    expect(result).not.toBeNull();
    expect(defender.hurtBy).toHaveBeenCalledWith(7, false, false);
    expect(defender.gotHit).toHaveBeenCalledWith({
      reaction: "hurt",
      relaunch: false,
      hitstun: 12,
      burns: false,
      again: false,
    });
  });

  it("hands on that a hit is one more of a blow already landed, which scales as that blow", () => {
    const attacker = body("hit", { swingLanded: true } as Partial<Entity>);
    const defender = body("hurt");
    landBlow(attacker, defender, context());
    expect(defender.hurtBy).toHaveBeenCalledWith(7, true, false);
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ again: true }));
  });

  it("decides the reaction before the blow is added to the combo", () => {
    // Both scalings read how many blows landed *before* this one, and `hurtBy`
    // is what counts it. Reversed, the opener would be held as if it were the
    // second blow of its own combo.
    const order: string[] = [];
    const attacker = body("hit");
    const defender = body("hurt", {
      hurtBy: vi.fn(() => {
        order.push("hurtBy");
        return 5;
      }),
      gotHit: vi.fn(() => {
        order.push("gotHit");
        return true;
      }),
    });
    landBlow(attacker, defender, context());
    expect(order).toEqual(["gotHit", "hurtBy"]);
  });

  describe("an invulnerable defender", () => {
    // Being on the floor, and getting up off it. Rank already stops a blow
    // interrupting; this is what stops it costing health while the victim can
    // neither block nor move.
    const attack = (): [Entity, Entity] => [body("hit"), body("hurt", { invulnerable: true })];

    it("is not hit at all — no damage, no reaction", () => {
      const [attacker, defender] = attack();
      expect(landBlow(attacker, defender, context())).toBeNull();
      expect(defender.hurtBy).not.toHaveBeenCalled();
      expect(defender.gotHit).not.toHaveBeenCalled();
    });

    it("does not spend the swing — the same active frames may still land", () => {
      const [attacker, defender] = attack();
      landBlow(attacker, defender, context());
      expect(attacker.markHit).not.toHaveBeenCalled();
    });

    it("leaves no spark and makes no noise", () => {
      const [attacker, defender] = attack();
      const ctx = context();
      landBlow(attacker, defender, ctx);
      expect(ctx.effects.spawn).not.toHaveBeenCalled();
      expect(defender.sound).not.toHaveBeenCalled();
      expect(attacker.sound).not.toHaveBeenCalled();
    });

    it("freezes nobody, so the attacker keeps swinging through", () => {
      const [attacker, defender] = attack();
      landBlow(attacker, defender, context());
      expect(attacker.freeze).not.toHaveBeenCalled();
      expect(defender.freeze).not.toHaveBeenCalled();
    });
  });

  it("tells the defender when the blow may lift them", () => {
    const attacker = body("hit", { attackRelaunch: true });
    const defender = body("hurt");
    landBlow(attacker, defender, context());
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ relaunch: true }));
  });

  it("hands over how long the blow holds, not how long the pose lasts", () => {
    const attacker = body("hit", { attackHitstun: 20 });
    const defender = body("hurt");
    landBlow(attacker, defender, context());
    expect(defender.gotHit).toHaveBeenCalledWith(expect.objectContaining({ hitstun: 20 }));
  });

  it("reports what the blow cost, not what it asked for", () => {
    // Damage is scaled by how long the combo has already run, and the defender
    // is what knows that — so the number in the result comes back from it.
    const attacker = body("hit");
    const defender = body("hurt");
    expect(landBlow(attacker, defender, context())?.damage).toBe(5);
    expect(defender.hurtBy).toHaveBeenCalledWith(7, false, false);
  });

  it("costs a blocking defender nothing", () => {
    const attacker = body("hit");
    const defender = body("hurt", { guarding: true });
    const result = landBlow(attacker, defender, context());
    expect(result?.blocked).toBe(true);
    expect(result?.damage).toBe(0);
    expect(defender.hurtBy).not.toHaveBeenCalled();
  });
});

describe("a state with no blow", () => {
  it("strikes nobody, whatever box its drawing holds", () => {
    const attacker = body("hit", { attackReaction: undefined, attackDamage: 0 } as Partial<Entity>);
    const defender = body("hurt");
    expect(landBlow(attacker, defender, context())).toBeNull();
    expect(defender.gotHit).not.toHaveBeenCalled();
  });
});

describe("a shot that opens a scene", () => {
  it("takes a body whole: no reaction, no damage, no spark, no pause", () => {
    const attacker = body("hit", { opens: "scene" });
    const defender = body("hurt");
    const ctx = context();
    expect(landBlow(attacker, defender, ctx)).toMatchObject({ damage: 0, blocked: false, flash: 0 });
    expect(defender.gotHit).not.toHaveBeenCalled();
    expect(defender.freeze).not.toHaveBeenCalled();
    expect(ctx.effects.spawn).not.toHaveBeenCalled();
  });

  it("is an ordinary blow on a guard: it bursts, and opens nothing", () => {
    const attacker = body("hit", { opens: "scene", attackBurst: "burst_m" } as Partial<Entity>);
    const defender = body("hurt", { guarding: true, guardHit: vi.fn(() => true) } as Partial<Entity>);
    const ctx = context();
    expect(landBlow(attacker, defender, ctx)?.blocked).toBe(true);
    expect(ctx.effects.spawn).toHaveBeenCalledWith("burst_m", expect.anything(), expect.anything());
  });
});

describe("the noise of a blow", () => {
  it("is played on the defender's side, as the original plays it", () => {
    const [attacker, defender] = [body("hit"), body("hurt")];
    landBlow(attacker, defender, context());
    expect(defender.sound).toHaveBeenCalledWith("hit_1");
    expect(attacker.sound).not.toHaveBeenCalled();
  });
});
