import { KI_A_POINT } from "../match/shotsMeet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { picksOf } from "./rushAddress";
import { stepOf, withRush } from "./rushSlots";
import { withCharge, withCharges } from "./smashCharge";
import type { AnimSteps } from "./swing";

const hit = { type: "hit", x: 20, w: 20 };
/** S3: a 5-frame wind-up, the hit box, a recovery. */
const anims: Record<string, AnimSteps> = { s3: { steps: [{ dur: 5 }, { dur: 6, boxes: [hit] }, { dur: 9 }] } };
const file: StatesFile = {
  initial: "idle",
  states: {
    idle: { anim: "s3", transitions: [] },
    reel_high: { anim: "s3", launch: [-0.75, -7.5], transitions: [] },
    smash_3: {
      anim: "s3",
      type: "high",
      damage: 30,
      transitions: [
        { when: ["cancelable", "pressed:blast"], to: "kame_up" },
        { when: "animEnd", to: "idle" },
      ],
    },
  },
};
const made = withCharge(file, anims, "smash_3");
const exits = (s: string) => (made.states[s].transitions ?? []).map((t) => `${[t.when].flat().join("+")}>${t.to}`);
/** Where holding Smash from S3's start for `frames` goes, with `ki` to spend: the level let go, or where it still holds. `Infinity`: never let go. */
function heldFor(frames: number, combo = false, ki = 60): string {
  return heldForAt(frames, combo, ki)[0];
}
/** `heldFor`, with the frame of S3 it let go on. */
function heldForAt(frames: number, combo = false, ki = 60): [string, number] {
  let state = "smash_3";
  let inState = 0;
  for (let f = 0; f <= Math.min(frames, 1000); f++, inState++) {
    const held = f < frames;
    const next = (made.states[state].transitions ?? []).find((t) =>
      (made.states[t.to]?.cost ?? 0) <= ki &&
      [t.when].flat().every((w) => {
        if (w === "held:smash") return held;
        if (w === "!held:smash") return !held;
        if (w === "combo") return combo;
        if (w.startsWith("frames:")) return inState >= Number(w.slice(7));
        if (w.startsWith("!frames:")) return inState < Number(w.slice(8));
        if (w.startsWith("!ki:")) return ki < Number(w.slice(4));
        return false;
      }),
    );
    if (next) [state, inState, ki] = [next.to, 0, ki - (made.states[next.to].cost ?? 0)];
    if (state.includes("_lv")) return [state, f];
  }
  return [state, frames];
}

describe("withCharge", () => {
  it("stops on the wind-up's pose while Smash is held, before the hit box is out", () => {
    expect(exits("smash_3").slice(1, 3)).toEqual(["frames:3+!frames:5+held:smash+combo>smash_3_charge_1_combo", "frames:3+!frames:5+held:smash>smash_3_charge_0"]);
    expect(made.states.smash_3_charge_0).toMatchObject({ anim: "s3", holdStep: 0 });
  });

  it("starts no charge on a press held once the blow is out, or it would strike twice", () => {
    // let go at once, pressed again from the frame the hit box is out (owner's recording, 2026-11-26)
    let state = "smash_3";
    for (let f = 0; f < 30; f++) {
      const next = (made.states[state].transitions ?? []).find((t) =>
        [t.when].flat().every((w) => {
          if (w === "held:smash") return f >= 5;
          if (w.startsWith("frames:")) return f >= Number(w.slice(7));
          if (w.startsWith("!frames:")) return f < Number(w.slice(8));
          return false;
        }),
      );
      if (next) state = next.to;
    }
    expect(state).toBe("smash_3");
  });

  it("leaves a tap a plain S3: let go before the first level, it is worth what S3 is", () => {
    expect(heldFor(2)).toBe("smash_3");
    expect(heldFor(8)).toBe("smash_3_lv0");
    expect(made.states.smash_3_lv0.damage).toBe(30);
  });

  it("reaches each level at its frame standing, and lets go by itself at the top", () => {
    expect([heldFor(12), heldFor(30), heldFor(50), heldFor(Infinity)]).toEqual(["smash_3_lv1", "smash_3_lv2", "smash_3_lv3", "smash_3_lv3"]);
  });

  it("starts a level up in a combo, the second a few frames on", () => {
    expect(heldFor(4, true)).toBe("smash_3_lv1");
    expect(heldFor(9, true)).toBe("smash_3_lv2");
  });

  it("is worth more and lifts higher each level, the top whitening the screen", () => {
    const lv = [1, 2, 3].map((n) => made.states[`smash_3_lv${n}`]);
    expect(lv.map((s) => s.damage)).toEqual([42, 54, 65]);
    expect(lv.map((s) => s.launches?.reel_high?.[1])).toEqual([-8.25, -9, -10.12]);
    expect(lv.map((s) => s.hitFlash)).toEqual([undefined, undefined, 8]);
  });

  it("costs ki each level past the first, and lets go at once with the level he has where the next is not to be paid for", () => {
    expect([0, 1, 2, 3].map((n) => made.states[`smash_3_charge_${n}`].cost)).toEqual([undefined, undefined, 5, 5]);
    expect(made.states.smash_3_charge_1_combo.cost).toBeUndefined();
    // the frame after the level is reached, held all the while: not the top's time
    expect(heldForAt(Infinity, false, 7)).toEqual(["smash_3_lv2", 26]);
    expect(heldForAt(Infinity, false, 0)).toEqual(["smash_3_lv1", 11]);
    expect(heldForAt(Infinity, true, 0)).toEqual(["smash_3_lv1", 4]);
    expect(heldForAt(Infinity)).toEqual(["smash_3_lv3", 60]);
  });

  it("blocks every blow while he holds, from the pose on, for ki", () => {
    for (const n of ["0", "1", "1_combo", "2", "3"]) expect(made.states[`smash_3_charge_${n}`].braces).toBe(KI_A_POINT);
    expect(made.states.smash_3.braces).toBeUndefined();
  });

  it("blocks as it did let go, until the blow is over: the pose straight into its 6 frames, the return not", () => {
    for (const n of [0, 1, 2, 3]) expect([made.states[`smash_3_lv${n}`].braces, made.states[`smash_3_lv${n}`].bracesFor]).toEqual([KI_A_POINT, 6]);
  });

  it("does nothing on a hold but let go: the release keeps S3's own ways out", () => {
    for (const n of [0, 1, 2, 3]) expect(exits(`smash_3_charge_${n}`)[0]).toBe(`!held:smash>smash_3_lv${n}`);
    expect(exits("smash_3_lv2")).toEqual(["cancelable+pressed:blast>kame_up", "animEnd>idle"]);
  });

  it("blinks from the first level, faster each level, the second reached with a sound", () => {
    expect([0, 1, 2, 3].map((n) => made.states[`smash_3_charge_${n}`].blinks)).toEqual([undefined, 6, 4, 2]);
    expect([0, 1, 2, 3].map((n) => made.states[`smash_3_charge_${n}`].sound)).toEqual([undefined, undefined, "ball_2d", undefined]);
    expect(made.states.smash_3_charge_1_combo.sound).toBeUndefined();
  });

  it("lifts a tap low, so he is soon down", () => {
    expect(made.states.smash_3.launches?.reel_high).toEqual([-0.75, -3.75]);
    expect(made.states.smash_3_lv0.launches?.reel_high).toEqual([-0.75, -3.75]);
  });

  it("boosts with RB by its own charge played fast, to the top, for the whole charge and a bar more; the plain blow at once without the ki", () => {
    expect(made.states.smash_3.boosts).toEqual({ hold: "smash", frames: 60, bar: 10, needs: 20 });
    expect(exits("smash_3")[0]).toBe("held:boost+!frames:1+!ki:20>smash_3_lv0");
    // the charge it plays, all of it: the boost goes on through these and ends on leaving them
    for (const n of ["0", "1", "1_combo", "2", "3"]) expect(made.states[`smash_3_charge_${n}`].charging).toBe(true);
    expect(made.states.smash_3_lv3.charging).toBeUndefined();
    expect(Object.keys(made.states).filter((n) => n.includes("_boost_") || n.endsWith("_max"))).toEqual([]);
  });

  it("breaks off the ki charge (LB) into the blow, the direction + Smash asking", () => {
    const charging = withCharge({ ...file, states: { ...file.states, charge: { anim: "s3", transitions: [{ when: "animEnd", to: "idle" }] } } }, anims, "smash_3");
    expect(charging.states.charge.transitions?.[0]).toEqual({ when: ["held:down", "!held:fwd", "!held:back", "pressed:smash"], to: "smash_3" });
    expect(withCharge(charging, anims, "smash_3")).toEqual(charging);
  });

  it("is the same made again over itself", () => {
    expect(withCharge(made, anims, "smash_3")).toEqual(made);
  });

  it("stops on the wind-up's last pose, the one before the blow, where it has more than one", () => {
    const two = { s3: { steps: [{ dur: 5 }, { dur: 5 }, { dur: 6, boxes: [hit] }, { dur: 9 }] } };
    const charged = withCharge(file, two, "smash_3");
    expect(charged.states.smash_3_charge_0.holdStep).toBe(1);
    expect(charged.states.smash_3.transitions?.[2]).toEqual({ when: ["frames:8", "!frames:10", "held:smash"], to: "smash_3_charge_0" });
  });

  it("stops on the step named, crouching before a leap, the rest of the wind-up played once let go", () => {
    // crouch 4, leap 2, blow 6: stopped crouching, the blow 2 frames after he lets go
    const leap = { s3: { steps: [{ dur: 2 }, { dur: 4 }, { dur: 2 }, { dur: 6, boxes: [hit] }, { dur: 4 }] } };
    const crouched = withCharge(file, leap, "smash_3", { stopOn: 1 });
    expect(crouched.states.smash_3_charge_0.holdStep).toBe(1);
    expect(crouched.states.smash_3.transitions?.[2]).toEqual({ when: ["frames:4", "!frames:6", "held:smash"], to: "smash_3_charge_0" });
    expect(() => withCharge(file, leap, "smash_3", { stopOn: 3 })).toThrow(/too short to stop on/);
  });

  it("will not charge a wind-up too short to stop on", () => {
    expect(() => withCharge(file, { s3: { steps: [{ dur: 2 }, { dur: 6, boxes: [hit] }] } }, "smash_3")).toThrow(/too short to stop on/);
  });
});

describe("withCharge on S1", () => {
  const s1File: StatesFile = {
    initial: "idle",
    states: {
      idle: { anim: "s3", transitions: [] },
      hurt_heavy: { anim: "s3", transitions: [] },
      sent_off: { anim: "s3", launch: [-4, -2.5], transitions: [] },
      smash_1: { anim: "s3", type: "stagger", damage: 30, transitions: [{ when: "animEnd", to: "idle" }] },
    },
  };
  const s1 = withCharge(s1File, anims, "smash_1");

  it("leaves a tap the blow it was, and sends him off flat from the first level, further each level", () => {
    expect(s1.states.smash_1).toMatchObject({ type: "stagger" });
    expect(s1.states.smash_1.launches).toBeUndefined();
    expect(s1.states.smash_1_lv0.type).toBe("stagger");
    expect([1, 2, 3].map((n) => s1.states[`smash_1_lv${n}`].type)).toEqual(["sendoff", "sendoff", "sendoff"]);
    expect([1, 2, 3].map((n) => s1.states[`smash_1_lv${n}`].launches?.sent_off)).toEqual([[-4, -2.5], [-5, -2.75], [-6.4, -3]]);
  });

  it("is charged under its own names, the way in on S1", () => {
    expect(s1.states.smash_1.transitions?.[3]).toEqual({ when: ["frames:3", "!frames:5", "held:smash"], to: "smash_1_charge_0" });
    expect(s1.states.smash_1_charge_3.transitions?.[0]).toEqual({ when: "!held:smash", to: "smash_1_lv3" });
  });

  it("holds the kick out and drives him forward on it, further and faster each level, raising dust", () => {
    // the fixture's animation: its blow is step 1, 6 frames long, after 5 of wind-up
    const reach = (st: string) => {
      const [[, speed], [until]] = s1.states[st].velAt!;
      return speed * (until - s1.states[st].velAt![0][0]);
    };
    expect(s1.states.smash_1).toMatchObject({ holdStep: 1, holdFrames: 5 + 6 + 6, trail: { fx: "dust", from: 5, to: 17 } });
    const levels = [0, 1, 2, 3].map((n) => reach(`smash_1_lv${n}`));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(new Set(levels).size).toBe(4);
    expect(s1.states.smash_1_lv2.velAt![0][1]).toBeGreaterThan(s1.states.smash_1_lv1.velAt![0][1]);
  });

  it("drives him with his own lunge where he names one, and stops it where the blow lands", () => {
    const planet = withCharge(s1File, anims, "smash_1", { lunge: { hold: [4, 10, 15, 20], speed: [6, 6, 6, 6] } });
    expect(planet.states.smash_1_lv3).toMatchObject({ velAt: [[0, 6], [6 + 20, 0]], stopsOnContact: true });
    expect(planet.states.smash_1.velAt).toEqual([[5, 6], [5 + 6 + 4, 0]]);
    expect(s1.states.smash_1_lv3.stopsOnContact).toBeUndefined();
  });

  it("plays the blow's poses over in turn through its drive where it cycles", () => {
    const knee = { s3: { steps: [{ dur: 4 }, { dur: 6, boxes: [hit] }, { dur: 6, boxes: [hit] }, { dur: 4 }] } };
    const cycled = withCharge(s1File, knee, "smash_1", { lunge: { hold: [4, 10, 15, 20], speed: [6, 6, 6, 6], cycles: true } });
    expect(cycled.states.smash_1_lv3).toMatchObject({ holdStep: 2, holdFrom: 1 });
    expect(withCharge(s1File, knee, "smash_1").states.smash_1_lv3.holdFrom).toBeUndefined();
  });

  it("holds the blow's last pose where it has more than one, the knee at its highest", () => {
    const knee = { s3: { steps: [{ dur: 4 }, { dur: 6, boxes: [hit] }, { dur: 6, boxes: [hit] }, { dur: 4 }] } };
    const kneed = withCharge(s1File, knee, "smash_1");
    expect(kneed.states.smash_1).toMatchObject({ holdStep: 2, holdFrames: 4 + 6 + 6 + 6 });
  });

  it("floors him with Smash alone tapped and stuns him charged, the top breaking a guard, where he stands (owner, 2026-11-29)", () => {
    const plain = withCharge({ ...s1File, states: { ...s1File.states, smash: { ...s1File.states.smash_1, type: "heavy" } } }, anims, "smash");
    expect([0, 1, 2, 3].map((n) => plain.states[`smash_lv${n}`].type)).toEqual(["down", "crumple", "crumple_2", "crumple_3"]);
    expect([0, 1, 2, 3].map((n) => plain.states[`smash_lv${n}`].breaksGuard)).toEqual([undefined, undefined, undefined, true]);
    // stunned, he stays in reach for the new combo; floored, he takes the knockdown's own push
    expect([0, 1, 2, 3].map((n) => plain.states[`smash_lv${n}`].pushes)).toEqual([undefined, 0, 0, 0]);
    // no hop any more: nothing takes him off the floor
    expect([0, 1, 2, 3].map((n) => plain.states[`smash_lv${n}`].carries)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("leaves S3 where he stands", () => {
    expect(made.states.smash_3_lv3.velAt).toBeUndefined();
  });

  it("crumples him at every level of S2, the tap a little, longer each, never pushing him away, the top breaking a guard", () => {
    const s2 = withCharge({ ...s1File, states: { ...s1File.states, smash_2: { ...s1File.states.smash_1, type: "down" } } }, anims, "smash_2");
    expect(s2.states.smash_2.type).toBe("crumple_0");
    expect([0, 1, 2, 3].map((n) => s2.states[`smash_2_lv${n}`].type)).toEqual(["crumple_0", "crumple", "crumple_2", "crumple_3"]);
    expect([0, 1, 2, 3].map((n) => s2.states[`smash_2_lv${n}`].breaksGuard)).toEqual([undefined, undefined, undefined, true]);
    // he stays in reach (owner, 2026-11-27)
    expect(["smash_2", ...[0, 1, 2, 3].map((n) => `smash_2_lv${n}`)].map((name) => s2.states[name].pushes)).toEqual([0, 0, 0, 0, 0]);
  });

  it("chases the opponent its top sends flying: RB, a bar, gone, out past him, its first level again, three times a combo", () => {
    // a blow's button waiting goes first: the Kamehameha off S1 with RB (owner, 2026-11-27)
    const yields = ["!pressed:attack", "!pressed:smash", "!pressed:blast", "!pressed:strike"];
    // RB alone: RB and forward is the dash after him (owner, 2026-11-30)
    const way = { when: ["chase", "pressed:boost", "!held:fwd", "!chased:3", ...yields], to: "smash_1_vanish" };
    // out beside him, past the blow's far edge: the fixture's 20 + 20, and 12 more
    expect(s1.states.smash_1_vanish).toMatchObject({ hidden: true, invulnerable: true, cost: 10, sound: "teleport_29", vanishes: true });
    // the opponent flies on while he waits, and hangs where he is while he comes out
    expect(s1.states.smash_1_vanish.stillsFoe).toBeUndefined();
    expect(s1.states.smash_1_vanish_out).toMatchObject({ hidden: true, invulnerable: true, stillsFoe: true, transitions: [{ when: "frames:3", to: "smash_1_chase" }] });
    expect(s1.states.smash_1_vanish_out.cost).toBeUndefined();
    expect(s1.states.smash_1_chase).toMatchObject({ appears: 52, quickens: 0.25, sinksAbove: true });
    expect(s1.states.smash_1_chase.velAt).toBeUndefined();
    // pressed early, gone until he has flown far enough; coming out at once if he flies no more
    expect(s1.states.smash_1_vanish.transitions).toEqual([
      { when: "flown:10", to: "smash_1_vanish_out" },
      { when: "landing", to: "smash_1_vanish_out" },
      { when: "!chase", to: "smash_1_vanish_out" },
    ]);
    expect(s1.states.smash_1_chase).toMatchObject({ type: s1.states.smash_1_lv1.type, damage: s1.states.smash_1_lv1.damage, replays: true, forces: true, stillsFoe: true });
    for (const name of ["idle", "smash_1", "smash_1_lv0", "smash_1_lv3"]) expect(s1.states[name].transitions?.[0]).toEqual(way);
    // off the chase only once its blow has landed, its pose held out in the air
    expect(s1.states.smash_1_chase.transitions?.[0]).toEqual({ ...way, when: [...way.when, "connected"] });
    expect(s1.states.smash_1_chase).toMatchObject({ holdStep: 1, holdFrames: 5 + 6 + 12, airborne: true });
    expect(withCharge(s1, anims, "smash_1")).toEqual(s1);
  });

  it("opens the same chase off S3 at every level, its blow marking where it lands; none without S1's", () => {
    const both = withCharge({ ...s1, states: { ...s1.states, reel_high: file.states.reel_high, smash_3: file.states.smash_3 } }, anims, "smash_3");
    for (const name of ["smash_3", "smash_3_lv0", "smash_3_lv3"]) {
      expect(both.states[name].opensChase).toBe(true);
      expect(both.states[name].transitions?.[0].to).toBe("smash_1_vanish");
    }
    expect(withCharge(both, anims, "smash_3")).toEqual(both);
    expect(made.states.smash_3.transitions?.some((t) => t.to.includes("vanish"))).toBe(false);
  });

  it("cries out as the charge reaches its top where the fighter names a cry", () => {
    expect(withCharge(s1File, anims, "smash_1", { fullCry: "line_04" }).states.smash_1_charge_3.sound).toBe("line_04");
    expect(s1.states.smash_1_charge_3.sound).toBeUndefined();
  });

  it("shakes the screen on its second and top levels' blows where the fighter asks, the second weaker and shorter", () => {
    const shaken = withCharge(s1File, anims, "smash_1", { chargeShake: { pattern: 3, frames: 24 } }).states;
    expect([1, 2, 3].map((level) => shaken[`smash_1_lv${level}`].hitShake)).toEqual([undefined, { pattern: 2, frames: 16 }, { pattern: 3, frames: 24 }]);
    // the tap is no charge
    expect([shaken.smash_1_lv0.hitShake, s1.states.smash_1_lv3.hitShake]).toEqual([undefined, undefined]);
  });

  it("lights its second and top levels' blows where the fighter names a light, the second's smaller", () => {
    const lit = withCharge(s1File, anims, "smash_1", { chargeLight: "ball" }).states;
    expect([1, 2, 3].map((level) => [lit[`smash_1_lv${level}`].hitLight, lit[`smash_1_lv${level}`].hitLightSize])).toEqual([
      [undefined, undefined],
      ["ball", 0.75],
      ["ball", undefined],
    ]);
    expect([lit.smash_1_lv0.hitLight, s1.states.smash_1_lv3.hitLight]).toEqual([undefined, undefined]);
  });

  it("holds a stunned opponent to the second level when begun in a combo, and leaves him enough to land it let go at once", () => {
    expect(s1.states.smash_1_charge_1_combo.holdsStun).toBe(true);
    // the fixture's blow is out the frame after the pose it charges on; 6 more to let go on the cue
    expect(s1.states.smash_1_charge_2.stunsAtLeast).toBe(0 + 6);
    // past the second level, and out of a combo, nothing holds him
    expect([s1.states.smash_1_charge_1.holdsStun, s1.states.smash_1_charge_3.stunsAtLeast, s1.states.smash_1_charge_3.holdsStun]).toEqual([undefined, undefined, undefined]);
  });

  it("starts the ender's animation over though the blow before played it: no charge is skipped", () => {
    expect(s1.states.smash_1.replays).toBe(true);
    // what follows it hands the animation over, the pose held where the charge stopped it
    expect([s1.states.smash_1_charge_0.replays, s1.states.smash_1_lv1.replays]).toEqual([undefined, undefined]);
  });

  it("hears the swing on the wind-up's last pose as the blow goes, never while he charges", () => {
    const swung = { s3: { steps: [{ dur: 5, sfx: [7] }, { dur: 6, boxes: [hit] }, { dur: 9 }] } };
    const made = withCharge(s1File, { ...anims, ...swung }, "smash_1");
    // plain, as the blow comes out; charging, not at all; let go, at once
    expect(made.states.smash_1.delaysStep).toEqual({ step: 0, at: 5 });
    expect(made.states.smash_1_charge_0.delaysStep).toEqual({ step: 0 });
    expect(made.states.smash_1_lv2.delaysStep).toEqual({ step: 0, at: 0 });
    // a pose with no sound of its own leaves the script as it is
    expect(s1.states.smash_1.delaysStep).toBeUndefined();
  });

  it("falls off the chase's blow as it lands where the fighter asks, no pose held", () => {
    const falls = withCharge(s1File, anims, "smash_1", { chaseFalls: true });
    expect(falls.states.smash_1_chase.holdStep).toBeUndefined();
    expect(falls.states.smash_1_chase.transitions?.slice(-2)).toEqual([
      { when: "connected", to: "jump_fall" },
      { when: "animEnd", to: "jump_fall" },
    ]);
    expect(s1.states.smash_1_chase.transitions?.some((t) => t.when === "connected" && t.to === "jump_fall")).toBe(false);
  });

  it("starts every chase's blow 3 frames before its hit box, whatever the blow: quick", () => {
    // the fixture's hit box is out 5 frames in: started at 2
    const chase = s1.states.smash_1_chase;
    expect(chase.startsAt).toBe(2);
    // its hang begins where it starts: keyed to frame 0, it never would, and he would fall through the kick
    expect(chase.air).toEqual([[2, { vx: 0, vy: 0, gravity: 0 }]]);
    // a blow out sooner than that is played from its start
    const quick = withCharge(s1File, { ...anims, quick: { steps: [{ dur: 2 }, { dur: 6, boxes: [hit] }] } }, "smash_1", { chaseAnim: "quick" });
    expect(quick.states.smash_1_chase.startsAt).toBeUndefined();
  });

  it("sends him off a side chase faster across than the top it chases, no higher", () => {
    const top = s1.states.smash_1_lv3.launches?.sent_off;
    const chase = s1.states.smash_1_chase.launches?.sent_off;
    expect(top && chase && chase[0]! / top[0]!).toBeCloseTo(1.4, 2);
    expect(chase?.[1]).toBe(top?.[1]);
  });

  it("chases down too where the fighter names a blow for it: RB and down, out over him, driving him into the floor", () => {
    const down = withCharge(s1File, anims, "smash_1", { chaseDownAnim: "s3" });
    expect(down.states.smash_1_vanish_down).toMatchObject({ hidden: true, cost: 10, vanishes: true });
    expect(down.states.smash_1_chase_down).toMatchObject({ type: "spike", airborne: true, stillsFoe: true, appears: 30, rises: 20 });
    // only asked for: at the edge the side vanish comes out on the near side, not over him
    expect(down.states.smash_1_vanish.transitions?.some((t) => t.to === "smash_1_chase_down")).toBe(false);
    // asked first, down held, from where he may be and off each chase once its blow has landed
    expect(down.states.idle.transitions?.slice(0, 2).map((t) => t.to)).toEqual(["smash_1_vanish_down", "smash_1_vanish"]);
    expect(down.states.smash_1_chase.transitions?.[0].when).toEqual(["chase", "pressed:boost", "held:down", "!chased:3", "!pressed:attack", "!pressed:smash", "!pressed:blast", "!pressed:strike", "connected"]);
    expect(withCharge(down, anims, "smash_1", { chaseDownAnim: "s3" })).toEqual(down);
    expect(s1.states.smash_1_vanish_down).toBeUndefined();
  });

  it("charges only the enders it knows how to send", () => {
    expect(() => withCharge(s1File, anims, "rush_1")).toThrow(/does not charge/);
  });
});

describe("withCharges after a rush tried", () => {
  it("holds and lets go in the new pick's animation, as npm run states would make it", () => {
    const read = (f: string) => JSON.parse(readFileSync(`data/entities/goku/${f}`, "utf8"));
    const states = read("states.json") as StatesFile;
    const animations = read("animations.json") as Record<string, AnimSteps & { steps: { frame: string; dur: number }[] }>;
    const { charge } = read("rush.json");
    const picks = { ...picksOf(states), smash_1: { anim: "b_80" } };
    const rushed = withRush(states, animations, read("attributes.json").hitstun, picks, stepOf(states));
    const charged = withCharges(rushed, animations, charge);
    expect(["smash_1", "smash_1_charge_1", "smash_1_lv1", "smash_1_lv3"].map((s) => charged.states[s].anim)).toEqual(["b_80", "b_80", "b_80", "b_80"]);
    // withRush alone: the ender new, its levels still the old blow's
    expect(rushed.states.smash_1_lv1.anim).not.toBe("b_80");
  });
});
