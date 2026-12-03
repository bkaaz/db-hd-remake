import { describe, expect, it } from "vitest";
import type { StateDef } from "../entity/states";
import { aimed, aimsIn, closeIn, throwIn } from "./rushEntries";

const ENDERS = ["smash_1", "smash_2", "smash_3"];

const exits = (states: Record<string, StateDef>, s: string) => (states[s].transitions ?? []).map((t) => `${[t.when].flat().join("+")}>${t.to}`);
/** A direction + Smash into its ender, and the same while it rests staying in `self`. */
const aim = (to: string, a: "back" | "fwd" | "down", self: string) => [`${aimed(a).join("+")}>${to}`, `${aimed(a).join("+")}+resting:${to}>${self}`];
const ground = (): Record<string, StateDef> => ({
  idle: { anim: "a", transitions: [{ when: "pressed:attack", to: "rush_1" }, { when: "pressed:smash", to: "smash" }] },
  crouch: { anim: "a", transitions: [{ when: "pressed:smash", to: "crouch_b" }] },
  jump_fall: { anim: "a", transitions: [{ when: "pressed:smash", to: "jump_b" }] },
});

describe("aimed", () => {
  it("takes down-back as back, never as down; down-forward as neither (owner, 2026-12-01)", () => {
    expect(aimed("back")).toEqual(["held:back", "!held:up", "pressed:smash"]);
    expect(aimed("fwd")).toEqual(["held:fwd", "!held:down", "!held:up", "pressed:smash"]);
    expect(aimed("down")).toEqual(["held:down", "!held:fwd", "!held:back", "pressed:smash"]);
  });
});

describe("aimsIn", () => {
  it("puts a direction + Smash ahead of Smash alone, standing and crouching, never in the air", () => {
    const states = ground();
    aimsIn(states, [["smash_1", "back"], ["smash_3", "down"]], ENDERS);
    expect(exits(states, "idle")).toEqual(["pressed:attack>rush_1", ...aim("smash_1", "back", "idle"), ...aim("smash_3", "down", "idle"), "pressed:smash>smash"]);
    expect(exits(states, "crouch").slice(0, 2)).toEqual(aim("smash_1", "back", "crouch"));
    expect(exits(states, "jump_fall")).toEqual(["pressed:smash>jump_b"]);
  });

  it("takes out what an ender no longer picked left behind, and puts nothing twice", () => {
    const states = ground();
    aimsIn(states, [["smash_1", "back"], ["smash_3", "down"]], ENDERS);
    aimsIn(states, [["smash_3", "down"]], ENDERS);
    expect(exits(states, "idle")).toEqual(["pressed:attack>rush_1", ...aim("smash_3", "down", "idle"), "pressed:smash>smash"]);
  });

  it("leaves back + Smash into a special of his own, the air's", () => {
    const states = ground();
    states.jump_fall.transitions!.unshift({ when: aimed("back"), to: "slash_down" });
    aimsIn(states, [["smash_1", "back"]], ENDERS);
    expect(exits(states, "jump_fall")[0]).toBe(`${aimed("back").join("+")}>slash_down`);
  });

  it("leaves a direction + Smash into an ender where Smash alone starts nothing: the ki charge's", () => {
    const states = { ...ground(), charge: { anim: "a", transitions: [{ when: aimed("down"), to: "smash_3" }] } };
    aimsIn(states, [["smash_3", "down"]], ENDERS);
    expect(exits(states, "charge")).toEqual([`${aimed("down").join("+")}>smash_3`]);
  });
});

describe("throwIn", () => {
  it("lets the other button turn a just-begun A1 or Smash into the throw, once, and none without a throw", () => {
    const states = { ...ground(), rush_1: { anim: "a", transitions: [] }, smash: { anim: "a", transitions: [] }, throw: { anim: "a", transitions: [] } };
    throwIn(states);
    throwIn(states);
    expect(exits(states, "rush_1")).toEqual(["grab+pressed:smash+!frames:3>throw"]);
    expect(exits(states, "smash")).toEqual(["grab+pressed:attack+!frames:3>throw"]);
    const { throw: _, ...none } = states;
    throwIn(none);
    expect(exits(none, "rush_1")).toEqual([]);
  });
});

describe("closeIn", () => {
  it("puts A1c ahead of A1, and takes it out again when it is not picked", () => {
    const states = ground();
    closeIn(states, "rush_1_close", true);
    expect(exits(states, "idle").slice(0, 2)).toEqual(["pressed:attack+close:attack>rush_1_close", "pressed:attack>rush_1"]);
    closeIn(states, "rush_1_close", false);
    expect(exits(states, "idle")[0]).toBe("pressed:attack>rush_1");
  });
});
