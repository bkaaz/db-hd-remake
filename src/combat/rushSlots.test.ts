import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { picksOf } from "./rushAddress";
import { framesOf, stoppedAdvantage } from "./chains";
import { withHitTypes } from "./hitTypes";
import { HIT_TYPES } from "./hitTypes";
import { DEFAULT_STEP, ENDER_DAMAGE, RUSH_DAMAGE, ATTACK_REST, rushLinks, stepOf, withRush, type BlowAnim, type Picks } from "./rushSlots";

const hit = { type: "hit" };
/** Wind-up, hit box, recovery, in that pose order: frames 70 → 71 → 70. */
const blow = (windup: number, active: number, recovery: number, last = "70"): BlowAnim => ({
  steps: [
    { frame: "70", dur: windup },
    { frame: "71", dur: active, boxes: [hit] },
    { frame: last, dur: recovery },
  ],
});

describe("withRush", () => {
  const anims: Record<string, BlowAnim> = { a: blow(6, 6, 6), b: blow(4, 8, 10), c: blow(10, 12, 16), quick: blow(0, 4, 4), s: blow(6, 6, 12) };
  const file: StatesFile = {
    initial: "idle",
    states: {
      idle: { anim: "a", transitions: [] },
      ...Object.fromEntries(["hurt_chain", "reel_heavy", "blown", "reel_down", "launched"].map((r) => [r, { anim: "a", vel: [-1, 0] as [number, number], transitions: [] }])),
      rush_1: { anim: "x", type: "light", damage: 20, transitions: [{ when: "animEnd", to: "idle" }] },
      rush_2: { anim: "x", type: "light", damage: 20, transitions: [{ when: "animEnd", to: "idle" }] },
      rush_3: { anim: "x", type: "heavy", damage: 25, transitions: [{ when: "animEnd", to: "idle" }] },
      smash: { anim: "x", type: "heavy", damage: 29, transitions: [{ when: "animEnd", to: "idle" }] },
    },
  };
  const step = { windup: 2, hit: 1 };
  const three: Picks = { rush_1: { anim: "a" }, rush_2: { anim: "b" }, rush_3: { anim: "c" } };
  const made = withRush(file, anims, 14, three, step);
  const exits = (f: StatesFile, s: string) => (f.states[s].transitions ?? []).map((t) => `${[t.when].flat().join("+")}>${t.to}`);

  it("puts each pick in its slot and walks Attack from one to the next", () => {
    expect(["rush_1", "rush_2", "rush_3"].map((s) => made.states[s].anim)).toEqual(["a", "b", "c"]);
    expect(exits(made, "rush_1")).toEqual(["cancelable+pressed:attack>rush_2", "cancelable+pressed:smash>smash", "animEnd>idle"]);
    expect(exits(made, "rush_3")).toEqual(["cancelable+pressed:smash>smash", "animEnd>idle"]);
  });

  it("makes a blow the line goes on from a flinch, and its last, whichever slot, sends him off", () => {
    expect([made.states.rush_1.type, made.states.rush_2.type, made.states.rush_3.type]).toEqual(["flinch", "flinch", "knockback"]);
  });

  it("rests after any blow of the line and any Smash, finished or stopped: not that attack again straight after, any other at once", () => {
    expect([made.states.rush_1.rests, made.states.rush_3.rests, made.states.smash.rests]).toEqual([ATTACK_REST, ATTACK_REST, ATTACK_REST]);
    // a new A1 and Smash alone wait it out; a cancel inside the rush is no new attack
    const idle = { anim: "a", transitions: [{ when: "pressed:attack", to: "rush_1" }, { when: "pressed:smash", to: "smash" }] };
    const standing = withRush({ ...file, states: { ...file.states, idle } }, anims, 14, three, step);
    expect(exits(standing, "idle")).toEqual(["pressed:attack+!resting:rush>rush_1", "pressed:smash+!resting:smash>smash"]);
    expect(standing.states.smash.restsAs).toBe("smash");
    expect(exits(standing, "rush_1").some((e) => e.includes("!resting"))).toBe(false);
  });

  it("leads every blow of the line into his beam, X1, where forward + Ki starts one standing, and only once", () => {
    const fwdKi = ["held:fwd", "!held:down", "!held:up", "pressed:blast"];
    const idle = { anim: "a", transitions: [{ when: fwdKi, to: "kame" }] };
    const beamy = withRush({ ...file, states: { ...file.states, idle, kame: { anim: "x", transitions: [] } } }, anims, 14, three, step);
    for (const slot of ["rush_1", "rush_2", "rush_3"]) expect(exits(beamy, slot).filter((e) => e.endsWith(">kame"))).toEqual([`cancelable+${fwdKi.join("+")}>kame`]);
    const again = withRush(beamy, anims, 14, three, step);
    expect(exits(again, "rush_2").filter((e) => e.endsWith(">kame"))).toHaveLength(1);
    expect(exits(made, "rush_1").some((e) => e.endsWith(">kame"))).toBe(false);
  });

  it("dashes in through a pick's wind-up where it lunges, and pushes its reaction away where it pushes, that slot alone", () => {
    const picked = withRush(file, anims, 14, { rush_1: { anim: "a" }, rush_2: { anim: "b", lunge: 4, pushes: -3 }, rush_3: { anim: "c" } }, step);
    expect(picked.states.rush_2.velAt).toEqual([[0, 4], [4, 1]]);
    expect(picked.states.rush_2.pushes).toBe(-3);
    expect([picked.states.rush_1.velAt?.[0], picked.states.rush_3.velAt?.[0]]).toEqual([[0, 2], [0, 2]]);
    expect([picked.states.rush_1.pushes, picked.states.rush_3.pushes]).toEqual([undefined, undefined]);
  });

  it("slides him forward while a pick's hit boxes are out where it slides, back to the step once they are gone", () => {
    const picked = withRush(file, anims, 14, { rush_1: { anim: "a" }, rush_2: { anim: "b", slides: 3 } }, step);
    // b: a 4-frame wind-up, its blow 8 frames
    expect(picked.states.rush_2.velAt).toEqual([[0, 2], [4, 3], [12, 1]]);
    expect(picked.states.rush_1.velAt).toEqual([[0, 2], [6, 1]]);
  });

  it("steps him nowhere through a pick that stands still, wind-up or blow", () => {
    const picked = withRush(file, anims, 14, { rush_1: { anim: "a", still: true }, rush_2: { anim: "b" } }, step);
    expect(picked.states.rush_1.velAt).toEqual([[0, 0]]);
    expect(picked.states.rush_2.velAt).toEqual([[0, 2], [4, 1]]);
  });

  it("gives Smash alone the blow picked for S0 at an ender's damage, its ways in left as they are", () => {
    const plain = withRush(file, anims, 14, { ...three, smash: { anim: "s" } }, step);
    expect([plain.states.smash.anim, plain.states.smash.damage, plain.states.smash.type]).toEqual(["s", 14, "heavy"]);
    expect(exits(plain, "smash")).toEqual(exits(made, "smash"));
    expect(made.states.smash.anim).toBe("x");
  });

  it("stops Attack's line at the first slot not picked", () => {
    const gap = withRush(file, anims, 14, { rush_1: { anim: "a" }, rush_3: { anim: "c" } }, step);
    expect(exits(gap, "rush_1")).toEqual(["cancelable+pressed:smash>smash", "animEnd>idle"]);
  });

  it("steps forward faster through the wind-up, slower from the hit box", () => {
    expect(made.states.rush_1.velAt).toEqual([[0, 2], [6, 1]]);
    const noWindup = withRush(file, anims, 14, { ...three, rush_1: { anim: "quick" } }, step);
    expect(noWindup.states.rush_1.velAt).toEqual([[0, 1]]);
  });

  describe("a slot's own way out, a special", () => {
    const wave = { when: ["cancelable", "held:fwd", "pressed:blast"], to: "kame" };
    const own = { ...made, states: { ...made.states, rush_1: { ...made.states.rush_1, transitions: [wave, ...made.states.rush_1.transitions!] } } };
    const again = withRush(own, anims, 14, { ...three, rush_1: { anim: "b" }, rush_1_close: { anim: "quick" } }, step);

    it("stays through a new pick, after the rush's ways on, and A1c leads there too", () => {
      expect(exits(again, "rush_1")).toEqual(["cancelable+pressed:attack>rush_2", "cancelable+pressed:smash>smash", "cancelable+held:fwd+pressed:blast>kame", "animEnd>idle"]);
      expect(exits(again, "rush_1_close")).toEqual(exits(again, "rush_1"));
    });

    it("leaves the window the combo's: a special is no link of the rush", () => {
      expect(again.states.rush_1.cancelBy).toBe(withRush(file, anims, 14, { ...three, rush_1: { anim: "b" } }, step).states.rush_1.cancelBy);
      expect(rushLinks(again, anims, 14).map((l) => l.to)).not.toContain("kame");
    });
  });

  describe("A1 thrown close", () => {
    const standing = { ...file, states: { ...file.states, idle: { anim: "a", transitions: [{ when: "pressed:attack", to: "rush_1" }] } } };
    const close = withRush(standing, anims, 14, { ...three, rush_1_close: { anim: "quick" } }, step);

    it("is asked for by the same press with the opponent close, ahead of A1", () => {
      expect(exits(close, "idle")).toEqual(["pressed:attack+close:attack+!resting:rush>rush_1_close", "pressed:attack+!resting:rush>rush_1"]);
    });

    it("leads on as A1 does, a flinch with its own window", () => {
      expect(exits(close, "rush_1_close")).toEqual(exits(close, "rush_1"));
      expect(close.states.rush_1_close.type).toBe("flinch");
      expect(rushLinks(close, anims, 14).filter((l) => l.from === "rush_1_close" && !(l.margin >= 0))).toEqual([]);
    });

    it("is gone, the way in too, when it is not picked", () => {
      const again = withRush(close, anims, 14, three, step);
      expect(exits(again, "idle")).toEqual(["pressed:attack+!resting:rush>rush_1"]);
    });
  });

  describe("A4 and the enders", () => {
    const deep = withRush(file, anims, 14, { ...three, rush_4: { anim: "a" }, smash_1: { anim: "s" }, smash_2: { anim: "s" }, smash_3: { anim: "s" } }, step);

    it("makes A4 out of rush_3's state, rush_3 then a flinch the line goes on from", () => {
      // its own damage the rush's, split over the four: 13, 12, 13, 12
      expect(deep.states.rush_4).toMatchObject({ anim: "a", damage: 12 });
      expect(["rush_1", "rush_2", "rush_3", "rush_4"].reduce((n, s) => n + deep.states[s].damage!, 0)).toBe(RUSH_DAMAGE);
      expect(deep.states.rush_3.type).toBe("flinch");
    });

    it("leaves each depth for the ender a direction asks for, any of them, and Smash alone for Smash, an ender made out of smash", () => {
      expect(exits(deep, "rush_2")).toEqual([
        "cancelable+pressed:attack>rush_3",
        "cancelable+held:fwd+!held:down+!held:up+pressed:smash>smash_1",
        "cancelable+held:back+!held:up+pressed:smash>smash_2",
        "cancelable+held:down+!held:fwd+!held:back+pressed:smash>smash_3",
        "cancelable+pressed:smash>smash",
        "animEnd>idle",
      ]);
      expect(deep.states.smash_2).toMatchObject({ anim: "s", damage: ENDER_DAMAGE });
      expect(exits(deep, "smash_2")).toEqual(["animEnd>idle"]);
    });

    it("takes the ends as the rule says: A4 and S1 send him off, S2 floors him, S3 lifts him", () => {
      expect(["rush_4", "smash_1", "smash_2", "smash_3"].map((s) => deep.states[s].type)).toEqual(["knockback", "knockback", "down", "launch"]);
    });

    it("throws every S where he stands, and steps A4 forward with the line, or it falls short", () => {
      expect(["smash_1", "smash_2", "smash_3"].map((s) => deep.states[s].velAt)).toEqual([undefined, undefined, undefined]);
      expect(deep.states.rush_4.velAt).toBeDefined();
    });

    it("keeps an ender's own way out through a new pick, cancelable to the end of its animation", () => {
      const up = { when: ["cancelable", "held:back", "pressed:blast"], to: "kame_up" };
      const withUp = { ...deep, states: { ...deep.states, smash_3: { ...deep.states.smash_3, transitions: [up, ...deep.states.smash_3.transitions!] } } };
      const again = withRush(withUp, anims, 14, { ...three, smash_3: { anim: "a" } }, step);
      expect(exits(again, "smash_3")).toEqual(["cancelable+held:back+pressed:blast>kame_up", "animEnd>idle"]);
      expect(again.states.smash_3.cancelBy).toBe(framesOf(anims.a));
    });

    it("takes a picked effect over the rule's", () => {
      const picked = withRush(file, anims, 14, { ...three, smash_1: { anim: "s", type: "trip" } }, step);
      expect(picked.states.smash_1.type).toBe("trip");
    });

    it("keeps a depth's own ways on a combo: one window, the tightest of them", () => {
      const own = (l: { from: string; to: string }) => l.to === `smash_${l.from.slice(-1)}` || l.to === `rush_${Number(l.from.slice(-1)) + 1}`;
      expect(rushLinks(deep, anims, 14).filter((l) => own(l) && !(l.margin >= 0))).toEqual([]);
    });

    it("lets a direction + Smash in the rush be taken where it cannot be a combo, the window still the depth's own", () => {
      // A4 has no ender of its own, so no window narrows for one
      expect(exits(deep, "rush_4").filter((e) => e.includes(">smash_"))).toHaveLength(3);
      expect(deep.states.rush_4.cancelBy).toBe(framesOf(anims.a));
    });

    it("never closes a window before it opens, so a link that cannot be a combo is still taken", () => {
      const late = { ...anims, slow: blow(40, 6, 6) };
      const made = withRush(file, late, 14, { rush_1: { anim: "a" }, smash_1: { anim: "slow" } }, step);
      const [link] = rushLinks(made, late, 14);
      expect(link.margin).toBeLessThan(0);
      expect(link.opens).toBeLessThanOrEqual(link.closes);
    });
  });

  describe("six presses", () => {
    // an ender slow enough that only a window narrowed for it keeps it a combo
    const slow = { ...anims, mid: blow(6, 4, 4) };
    const enders = { smash_1: { anim: "mid" }, smash_2: { anim: "mid" }, smash_3: { anim: "mid" } };
    const line = { rush_1: { anim: "a" }, rush_2: { anim: "b" }, rush_3: { anim: "a" }, rush_4: { anim: "b" }, rush_5: { anim: "a" }, rush_6: { anim: "b" } };
    const six: Picks = { ...line, ...enders };
    const long = withRush(file, slow, 14, six, step);

    it("walks Attack to A6, which sends him off; A4 and A5 go on as flinches", () => {
      expect(exits(long, "rush_5")[0]).toBe("cancelable+pressed:attack>rush_6");
      expect(["rush_4", "rush_5", "rush_6"].map((s) => long.states[s].type)).toEqual(["flinch", "flinch", "knockback"]);
      expect(long.states.rush_6.velAt).toBeDefined();
    });

    it("keeps every ender a combo off every blow but the last, A4 and A5 too", () => {
      const links = rushLinks(long, slow, 14).filter((l) => l.from !== "rush_6" && l.to.startsWith("smash_") && l.to !== "smash");
      expect(new Set(links.map((l) => l.from))).toEqual(new Set(["rush_1", "rush_2", "rush_3", "rush_4", "rush_5"]));
      expect(links.filter((l) => !(l.margin >= 0))).toEqual([]);
    });
  });

  it("gives each cancel the longest window that is still a combo, never past its animation", () => {
    const links = rushLinks(made, anims, 14);
    expect(links.map((l) => l.margin >= 0)).toEqual([true, true]);
    for (const l of links) {
      const by = made.states[l.from].cancelBy!;
      expect(l.margin === 0 || by === framesOf(anims[made.states[l.from].anim])).toBe(true);
    }
    // the line's last: no way on to time, Smash alone open to its end
    expect(made.states.rush_3.cancelBy).toBe(framesOf(anims.c));
  });

  it("leaves no advantage where the string stops, but on its last blow: a stopped rush does not loop", () => {
    const typed = withHitTypes(made);
    const left = (s: string) => stoppedAdvantage(typed.states[s], anims[typed.states[s].anim], 14);
    expect([left("rush_1"), left("rush_2")]).toEqual([0, 0]);
    // its stance held to the frame the defender is free, the animation itself untouched
    expect(made.states.rush_1.holdStep).toBe(anims.a.steps.length - 1);
    expect(made.states.rush_3.holdStep).toBeUndefined();
  });

  it("holds nothing where the blow's own recovery already outlasts the hitstun", () => {
    const long = { ...anims, a: blow(6, 6, 60) };
    expect(withRush(file, long, 14, three, step).states.rush_1.holdStep).toBeUndefined();
  });

  it("says when a link cannot be a combo however it is cancelled", () => {
    // a flinch's hitstun cannot cover a recovery this long before the next hit
    expect(HIT_TYPES.flinch.hitstun).toBeLessThan(60);
    const slow = { ...anims, long: blow(2, 60, 4) };
    const links = rushLinks(withRush(file, slow, 14, { ...three, rush_1: { anim: "long" } }, step), slow, 14);
    expect(links[0].opens > links[0].closes || links[0].margin < 0).toBe(true);
  });
});

describe("stepOf", () => {
  it("is how fast his rush_1 steps, or the default for one that does not", () => {
    const file = (velAt?: [number, number][]): StatesFile => ({ initial: "idle", states: { rush_1: { anim: "a", velAt, transitions: [] } } });
    expect(stepOf(file([[0, 2], [6, 1]]))).toEqual({ windup: 2, hit: 1 });
    expect(stepOf(file())).toEqual(DEFAULT_STEP);
  });
});

describe("his own blow of several parts, picked again", () => {
  it("goes on into its next part and steps as it did, as the panel tries it", () => {
    const anims: Record<string, BlowAnim> = { a: blow(6, 6, 6), b: blow(4, 8, 10) };
    const velAt: [number, number][] = [[0, 3], [6, 1]];
    const file: StatesFile = {
      initial: "idle",
      states: {
        idle: { anim: "a", transitions: [] },
        rush_1: { anim: "a", velAt, type: "light", damage: 20, transitions: [{ when: "animEnd", to: "rush_1_2" }] },
        rush_1_2: { anim: "b", type: "light", damage: 20, transitions: [{ when: "animEnd", to: "idle" }] },
      },
    };
    const made = withRush(file, anims, 14, picksOf(file), stepOf(file));
    expect(made.states.rush_1.transitions?.find((t) => t.when === "animEnd")?.to).toBe("rush_1_2");
    expect(made.states.rush_1.velAt).toEqual(velAt);
  });
});
