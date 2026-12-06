import { describe, expect, it } from "vitest";
import { Combo, RELAUNCH_LIMIT } from "./combo";

describe("Combo", () => {
  it("starts at nothing", () => {
    const c = new Combo();
    expect(c.hits).toBe(0);
    expect(c.damage).toBe(0);
  });

  it("counts blows and what they cost", () => {
    const c = new Combo();
    c.hit(7);
    c.hit(9);
    expect(c.hits).toBe(2);
    expect(c.damage).toBe(16);
  });

  it("shows only the hits that cost something: a grab opening a scene for nothing is none", () => {
    const c = new Combo();
    c.hit(0);
    expect([c.hits, c.shownHits]).toEqual([1, 0]);
    c.hit(30);
    expect([c.hits, c.shownHits]).toEqual([2, 1]);
  });

  it("keeps counting while the fighter stays in reactions", () => {
    const c = new Combo();
    c.hit(7);
    c.enter(1); // flinch
    c.hit(9);
    c.enter(2); // stagger
    c.hit(10);
    c.enter(3); // knockdown
    expect(c.hits).toBe(3);
    expect(c.damage).toBe(26);
  });

  it("resets the moment the fighter has control again", () => {
    const c = new Combo();
    c.hit(7);
    c.hit(9);
    c.enter(0); // idle, or an attack of their own
    expect(c.hits).toBe(0);
    expect(c.damage).toBe(0);
  });

  describe("the relaunch limit", () => {
    /** One blow able to lift, landing on the fighter. False when it is refused. */
    const uppercut = (c: Combo): boolean => {
      if (!c.canRelaunch) return false;
      c.relaunch();
      c.hit(14);
      c.enter(3); // knocked down
      return true;
    };

    it("allows a lift while there is budget left", () => {
      expect(new Combo().canRelaunch).toBe(true);
    });

    it("does not spend the budget on the blow that opens the combo", () => {
      // It lifts somebody who was standing there: a launch, not a *re*-launch,
      // and charging the opener for it costs the string its own finisher.
      const c = new Combo();
      expect(uppercut(c)).toBe(true);
      expect(c.lifts).toBe(0);
    });

    it("spends it on every lift after that", () => {
      const c = new Combo();
      uppercut(c);
      uppercut(c);
      expect(c.lifts).toBe(1);
    });

    it("is the uppercut loop that it closes", () => {
      // Rank alone cannot: a knockdown replacing a knockdown is an equal rank,
      // which is exactly what a combo is allowed to do.
      const c = new Combo();
      for (let i = 0; i < RELAUNCH_LIMIT + 1; i++) expect(uppercut(c)).toBe(true);
      expect(uppercut(c)).toBe(false);
    });

    it("hands the budget back when the fighter has control again", () => {
      const c = new Combo();
      for (let i = 0; i < RELAUNCH_LIMIT + 1; i++) uppercut(c);
      c.enter(0);
      expect(c.lifts).toBe(0);
      expect(c.canRelaunch).toBe(true);
    });

    it("spends once on a move, however many of its hits lift", () => {
      // Vegetto's back + S after his rush: A6 and the kick's first hit spend it
      // all, and its later hits must still lift him or he falls out of the kick
      const c = new Combo();
      const a6 = {}, kick = {};
      c.enter(1);
      c.relaunch(a6);
      c.relaunch(kick);
      expect(c.canRelaunch).toBe(false);
      for (let i = 0; i < 3; i++) {
        expect(c.mayLift(kick)).toBe(true);
        c.relaunch(kick);
      }
      expect(c.lifts).toBe(RELAUNCH_LIMIT);
      expect(c.mayLift({})).toBe(false);
      expect(c.mayLift()).toBe(false);
    });

    it("keeps the budget spent while the fighter stays helpless", () => {
      const c = new Combo();
      c.enter(1); // flinching
      c.relaunch();
      c.enter(3); // knocked down
      c.enter(4); // and now on the floor
      expect(c.lifts).toBe(1);
    });
  });

  it("counts a blow that lands without interrupting", () => {
    // A jab at someone already being knocked down is refused a reaction, so no
    // state is entered at all — but it hit, and the combo is one longer.
    const c = new Combo();
    c.enter(3);
    c.hit(6);
    expect(c.hits).toBe(1);
    expect(c.damage).toBe(6);
  });
});

describe("Combo without our limits", () => {
  // A fighter ported from the cartridge, compared to the original, which
  // scales nothing and lets every blow land as it was made.
  function beaten(limited: boolean): Combo {
    const c = new Combo(limited);
    c.enter(2);
    for (let i = 0; i < 3; i++) {
      c.relaunch();
      c.hit(10);
    }
    return c;
  }

  it("leaves the third blow's damage and hitstun whole", () => {
    expect(beaten(false).worth(19)).toBe(19);
    expect(beaten(false).hold(26)).toBe(26);
  });

  it("never refuses a relaunch", () => {
    expect(beaten(false).canRelaunch).toBe(true);
  });

  it("scales the same blow when the limits are on", () => {
    expect(beaten(true).worth(19)).toBeLessThan(19);
    expect(beaten(true).hold(26)).toBeLessThan(26);
    expect(beaten(true).canRelaunch).toBe(false);
  });

  it("remembers a reaction given once a combo until he is free again", () => {
    const c = new Combo();
    c.enter(1);
    c.give("crumple");
    c.enter(1);
    expect(c.gave("crumple")).toBe(true);
    c.enter(0);
    expect(c.gave("crumple")).toBe(false);
  });

  it("scales by blows, not hits: a blow's later hits are worth its first, and the next blow counts it once", () => {
    const c = new Combo();
    c.hit(10); // a blow of one hit
    const first = c.worth(100);
    c.hit(10); // a blow of three hits
    expect(c.worth(100, true)).toBe(first);
    c.hit(10, true);
    c.hit(10, true);
    expect(c.hits).toBe(4);
    // the next blow is the third, scaled once for each of the two before it
    const three = new Combo();
    three.hit(10);
    three.hit(10);
    expect(c.worth(100)).toBe(three.worth(100));
    expect(c.hold(20)).toBe(three.hold(20));
  });

  it("takes no step for a blow that stuns: the combo it opens starts where this one stood", () => {
    const c = new Combo();
    c.hit(10);
    const before = c.worth(100);
    c.hit(10, false, false); // the stun
    expect(c.worth(100)).toBe(before);
    expect(c.hits).toBe(2);
  });

  it("keeps a paid blow above its own floor however long the combo", () => {
    const c = new Combo();
    for (let i = 0; i < 30; i++) c.hit(1);
    expect(c.worth(100, false, true)).toBe(60);
    expect(c.worth(100)).toBe(35);
  });

  it("scales by the numbers it is given, the balance tab's: none off at a step of 0", () => {
    const c = new Combo();
    c.tuning = { step: 0, floor: 35, paidFloor: 60, hitstunFloor: 50 };
    for (let i = 0; i < 10; i++) c.hit(1);
    expect(c.worth(100)).toBe(100);
    c.tuning = { step: 50, floor: 20, paidFloor: 60, hitstunFloor: 50 };
    expect(c.worth(100)).toBe(20);
  });
});
