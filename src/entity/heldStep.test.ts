import { describe, expect, it } from "vitest";
import type { StateDef } from "./states";
import { heldTurn, playedFrames, staysOnStep } from "./heldStep";

const POSE: StateDef = { anim: "pose", holdStep: 2, transitions: [] };

describe("staysOnStep", () => {
  it("holds only the named step, for as long as the state lasts", () => {
    expect(staysOnStep(POSE, 2, 9999)).toBe(true);
    expect(staysOnStep(POSE, 1, 1)).toBe(false);
    expect(staysOnStep({ ...POSE, holdStep: undefined }, 2, 1)).toBe(false);
    expect(staysOnStep(undefined, 0, 1)).toBe(false);
  });

  it("lets go on the frame `holdFrames` names, not before", () => {
    const rise = { ...POSE, holdFrames: 30 };
    expect(staysOnStep(rise, 2, 29)).toBe(true);
    expect(staysOnStep(rise, 2, 30)).toBe(false);
  });

  it("lets go once its blow lands, where the drive stops on contact", () => {
    const drive = { ...POSE, holdFrames: 30, stopsOnContact: true as const };
    expect(staysOnStep(drive, 2, 5, false)).toBe(true);
    expect(staysOnStep(drive, 2, 5, true)).toBe(false);
    expect(staysOnStep({ ...POSE, holdFrames: 30 }, 2, 5, true)).toBe(true);
  });

  it("holds step 0 as any other", () => {
    expect(staysOnStep({ ...POSE, holdStep: 0 }, 0, 1)).toBe(true);
  });
});

describe("heldTurn", () => {
  it("goes back to the first of the steps it plays over, and stays on the held one with none", () => {
    expect(heldTurn({ holdStep: 2, holdFrom: 1 }, 2)).toBe(1);
    expect(heldTurn({ holdStep: 2 }, 2)).toBe(2);
  });
});

describe("playedFrames", () => {
  const steps = [{ dur: 4 }, { dur: 3 }, { dur: 5 }];

  it("is the animation's length with nothing held", () => {
    expect(playedFrames(undefined, steps)).toBe(12);
    expect(playedFrames({ holdStep: undefined }, steps)).toBe(12);
  });

  it("holds the last step to holdFrames: a recovery made longer", () => {
    expect(playedFrames({ holdStep: 2, holdFrames: 20 }, steps)).toBe(20);
  });

  it("holds a step inside it, the steps after still played", () => {
    expect(playedFrames({ holdStep: 0, holdFrames: 10 }, steps)).toBe(18);
  });

  it("never shortens it: a hold that ends before the step does is no hold", () => {
    expect(playedFrames({ holdStep: 2, holdFrames: 5 }, steps)).toBe(12);
  });

  it("never ends with a step held for good", () => {
    expect(playedFrames({ holdStep: 1 }, steps)).toBe(Infinity);
  });
});
