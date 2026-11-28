import { describe, expect, it } from "vitest";
import { armFor, attacks, COUNTER_TUNING, counterFatigue, counterFrom, CounterWindow, type CounterArm, type CounterHands } from "./counterWindow";

/** Hands against a blow coming, with ki for any counter. */
const hands = (h: Partial<CounterHands>): CounterHands => ({ guardPressed: false, boostPressed: false, guardHeld: false, towards: false, away: false, foeAttacking: true, ki: 60, spent: false, ...h });
const NEUTRAL: CounterArm = { from: "neutral" };
const REACTION: CounterArm = { from: "reaction" };
const T = COUNTER_TUNING;

function ticks(w: CounterWindow, n: number): void {
  for (let i = 0; i < n; i++) w.tick();
}

describe("the counter's window", () => {
  it("arms the easy one as guard is pressed with towards, for its frames, then shuts unmet", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true, guardHeld: true, towards: true }), NEUTRAL);
    expect(w.armed).toBe("counter");
    ticks(w, T.neutral - 1);
    expect(w.armed).toBe("counter");
    w.tick();
    expect(w.armed).toBeNull();
  });

  it("arms the timed one on guard alone, narrower; away with guard arms nothing, it is a guard", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true }), NEUTRAL);
    expect(w.armed).toBe("counter_timed");
    expect(T.timed).toBeLessThan(T.neutral);
    ticks(w, T.timed);
    expect(w.armed).toBeNull();
    w.read(hands({ guardPressed: true, away: true }), NEUTRAL);
    w.read(hands({ guardHeld: true, away: true }), NEUTRAL);
    expect(w.armed).toBeNull();
  });

  it("arms as towards is pressed while guard is held, not while it stays held, nor on away", () => {
    const w = new CounterWindow();
    w.read(hands({ guardHeld: true }), NEUTRAL);
    expect(w.armed).toBeNull();
    w.read(hands({ guardHeld: true, towards: true }), NEUTRAL);
    expect(w.armed).toBe("counter");
    w.clear();
    w.read(hands({ guardHeld: true, towards: true }), NEUTRAL);
    expect(w.armed).toBeNull();
  });

  it("arms nothing at nothing coming, without the ki for it, without guard, or where he may not", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true, towards: true, foeAttacking: false }), NEUTRAL);
    w.read(hands({ guardPressed: true, towards: true, ki: 9 }), NEUTRAL);
    w.read(hands({ guardPressed: true, ki: 9 }), NEUTRAL);
    w.read(hands({ towards: true }), NEUTRAL);
    w.read(hands({ guardPressed: true }), null);
    expect(w.armed).toBeNull();
    // a bar for the timed one too
    w.read(hands({ guardPressed: true, ki: 10 }), NEUTRAL);
    expect(w.armed).toBe("counter_timed");
  });

  it("arms only the timed one on a full fatigue gauge, the one that costs none", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true, towards: true, spent: true }), NEUTRAL);
    w.read(hands({ guardPressed: true, spent: true }), REACTION);
    expect(w.armed).toBeNull();
    w.read(hands({ guardPressed: true, spent: true }), NEUTRAL);
    expect(w.armed).toBe("counter_timed");
  });

  it("arms a striking counter on guard alone reeling or in an exchange, whatever the direction", () => {
    for (const arm of [REACTION, { from: "exchange", window: 6 } as CounterArm]) {
      for (const h of [{ guardPressed: true }, { guardPressed: true, away: true }]) {
        const w = new CounterWindow();
        w.read(hands(h), arm);
        expect(w.armed).toBe("counter");
      }
    }
  });

  it("arms on RB reeling or in an exchange, the button that chases; on his feet RB is not a counter", () => {
    for (const arm of [REACTION, { from: "exchange", window: 6 } as CounterArm]) {
      const w = new CounterWindow();
      w.read(hands({ boostPressed: true }), arm);
      expect(w.armed).toBe("counter");
    }
    const w = new CounterWindow();
    w.read(hands({ boostPressed: true }), NEUTRAL);
    w.read(hands({ boostPressed: true, towards: true }), NEUTRAL);
    expect(w.armed).toBeNull();
  });

  it("is not drawn out by pressing again while armed, and arms again at once once it ran out", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true, towards: true }), NEUTRAL);
    for (let i = 1; i < T.neutral; i++) {
      w.tick();
      w.read(hands({ guardPressed: true, towards: true }), NEUTRAL);
    }
    w.tick();
    expect(w.armed).toBeNull();
    // no lockout
    w.read(hands({ guardPressed: true, towards: true }), NEUTRAL);
    expect(w.armed).toBe("counter");
  });

  it("takes its windows from its tuning", () => {
    const w = new CounterWindow();
    w.tuning = { ...T, timed: 2, reaction: 0 };
    w.read(hands({ guardPressed: true }), NEUTRAL);
    ticks(w, 1);
    expect(w.armed).toBe("counter_timed");
    w.tick();
    expect(w.armed).toBeNull();
    w.read(hands({ guardPressed: true }), REACTION);
    expect(w.armed).toBeNull();
  });

  it("is spent by the blow it meets", () => {
    const w = new CounterWindow();
    w.read(hands({ guardPressed: true, towards: true }), NEUTRAL);
    w.clear();
    expect(w.armed).toBeNull();
  });

  it("costs the timed one no fatigue, its reward; the rest as where it was armed from", () => {
    expect(counterFatigue("counter_timed", "neutral", T)).toBe(0);
    expect([counterFatigue("counter", "neutral", T), counterFatigue("counter", "reaction", T), counterFatigue("counter", "exchange", T)]).toEqual([10, 15, 10]);
  });
});

describe("what a counter is armed against", () => {
  it("a blow, or one coming out of a vanish; not standing, walking or jumping", () => {
    expect([attacks({ anim: "a", damage: 20 }), attacks({ anim: "a", type: "flinch" }), attacks({ anim: "a", hidden: true })]).toEqual([true, true, true]);
    expect([attacks({ anim: "i" }), attacks({ anim: "j", airborne: true }), attacks(undefined)]).toEqual([false, false, false]);
  });
});

describe("where a counter may be armed from", () => {
  it("on his feet, guarding or in the air: neutral; not in an attack, a vanish, nor untouchable", () => {
    expect([counterFrom({ anim: "a" }), counterFrom({ anim: "a", rank: 0 })]).toEqual(["neutral", "neutral"]);
    expect([
      counterFrom({ anim: "a", damage: 20 }),
      counterFrom({ anim: "a", type: "flinch" }),
      counterFrom({ anim: "a", hidden: true }),
      counterFrom({ anim: "a", rank: 4, invulnerable: true }),
      counterFrom(undefined),
    ]).toEqual([null, null, null, null, null]);
  });

  it("reeling from any blow, the rush's flinch too, but not lying", () => {
    expect([counterFrom({ anim: "a", rank: 1 }), counterFrom({ anim: "a", rank: 3 })]).toEqual(["reaction", "reaction"]);
    expect(counterFrom({ anim: "a", rank: 4 })).toBeNull();
  });
});

describe("an exchange of counters", () => {
  const blow = { anim: "a", damage: 30 };

  it("arms a counter of the counter where his blow was countered, shorter each time, none past the third", () => {
    expect(armFor(blow, true, 1)).toEqual({ from: "exchange", window: 6 });
    expect(armFor(blow, true, 2)).toEqual({ from: "exchange", window: 4 });
    expect(armFor(blow, true, 3)).toBeNull();
  });

  it("arms nothing in a blow countered with no counter coming, and as counterFrom says elsewhere", () => {
    expect(armFor(blow, true, 0)).toBeNull();
    expect(armFor(blow, false, 1)).toBeNull();
    expect(armFor({ anim: "i" }, false, 0)).toEqual(NEUTRAL);
    expect(armFor({ anim: "c", rank: 1 }, false, 0)).toEqual(REACTION);
  });
});

