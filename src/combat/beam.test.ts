import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { beamOf, chargeOf, withBeam } from "./beam";

const fwdKi = ["held:fwd", "!held:down", "!held:up", "pressed:blast"];
/** Goku's Kamehameha in short: 20 frames to the second level, 12 to the third, let go of at either. */
const file: StatesFile = {
  initial: "idle",
  states: {
    idle: { anim: "i", transitions: [{ when: fwdKi, to: "kame" }, { when: "pressed:blast", to: "ki" }] },
    kame: {
      anim: "k",
      transitions: [
        { when: ["frames:20", "released:blast"], to: "go_s" },
        { when: "frames:20", to: "kame_2" },
      ],
    },
    kame_2: {
      anim: "k",
      transitions: [
        { when: ["frames:12", "released:blast"], to: "go_m" },
        { when: "frames:12", to: "go_l" },
      ],
    },
    hold_top: { anim: "k", transitions: [{ when: "frames:8", to: "go_l" }] },
    go_s: { anim: "k", transitions: [] },
    go_m: { anim: "k", transitions: [] },
    go_l: { anim: "k", transitions: [] },
  },
};

describe("his beam", () => {
  it("is what forward + Ki starts standing", () => {
    expect(beamOf(file.states)).toBe("kame");
    expect(beamOf({ idle: { anim: "i", transitions: [{ when: "pressed:blast", to: "ki" }] } })).toBeUndefined();
  });

  it("charges through the states Ki let go of leaves, to the top", () => {
    expect(chargeOf(file.states, "kame")).toEqual({ states: ["kame", "kame_2"], frames: 32 });
  });

  it("charges through a state his file marks charging, a pose held past the top", () => {
    const held = { ...file.states, kame_2: { ...file.states.kame_2, transitions: [file.states.kame_2.transitions![0], { when: "frames:12", to: "hold_top" }] }, hold_top: { ...file.states.hold_top, charging: true } };
    expect(chargeOf(held, "kame")).toEqual({ states: ["kame", "kame_2", "hold_top"], frames: 40 });
  });

  it("is boosted by RB at its start, its whole charge for a bar, the least let go of at once without the ki", () => {
    const made = withBeam(file);
    expect(made.states.kame.boosts).toEqual({ hold: "blast", frames: 32, bar: 10, needs: 10 });
    expect([made.states.kame.charging, made.states.kame_2.charging, made.states.go_l.charging]).toEqual([true, true, undefined]);
    expect(made.states.kame.transitions?.[0]).toEqual({ when: ["held:boost", "!ki:10"], to: "go_s" });
  });

  it("charges past a wind-up that leads on by itself, boosted where the charge begins (Mr. Buu's Mightiness Bomber)", () => {
    const wound: StatesFile = { ...file, states: { ...file.states, idle: { anim: "i", transitions: [{ when: fwdKi, to: "arm" }] }, arm: { anim: "a", transitions: [{ when: "animEnd", to: "kame" }] } } };
    expect(chargeOf(wound.states, "arm")).toEqual({ states: ["kame", "kame_2"], frames: 32 });
    const made = withBeam(wound);
    expect([made.states.arm.boosts, made.states.kame.boosts?.frames]).toEqual([undefined, 32]);
  });

  it("charges on past a let-go by Ki no longer held, ahead of its release (Buu's Energy Sphere)", () => {
    const early = { when: ["frames:20", "!held:blast"], to: "go_s" };
    const buu = { ...file.states, kame: { ...file.states.kame, transitions: [early, ...file.states.kame.transitions!] } };
    expect(chargeOf(buu, "kame")).toEqual({ states: ["kame", "kame_2"], frames: 32 });
  });

  it("is the same made again over itself", () => {
    expect(withBeam(withBeam(file))).toEqual(withBeam(file));
  });

  it("boosts nothing where the beam goes at once", () => {
    const atOnce: StatesFile = { ...file, states: { ...file.states, kame: { anim: "k", transitions: [{ when: "released:blast", to: "go_s" }] } } };
    expect(withBeam(atOnce)).toEqual(atOnce);
  });
});
