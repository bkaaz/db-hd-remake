import { describe, expect, it } from "vitest";
import type { StateDef } from "../entity/states";
import { LONGEST, SuperFlash } from "./superFlash";

const charge: StateDef = { anim: "a", cost: 10, charging: true };
const held: StateDef = { anim: "a", charging: true };
const going: StateDef = { anim: "a", ball: { at: [0, 0], grow: 1 } } as StateDef;
const firing: StateDef = { anim: "a", fires: { spawn: "beam", at: [0, 0] } } as StateDef;
const idle: StateDef = { anim: "a" };

const begun = (): SuperFlash => {
  const f = new SuperFlash();
  f.begin();
  f.enter(charge);
  return f;
};

describe("SuperFlash", () => {
  it("is off until begun", () => {
    expect(new SuperFlash().on).toBe(false);
  });

  it("lasts through the start-up and ends as the shot leaves", () => {
    const f = begun();
    expect(f.on).toBe(true);
    expect(f.enter(going)).toBe(true);
    expect(f.enter(firing)).toBe(false);
    expect(f.on).toBe(false);
  });

  it("ends as he holds the charge on into its next state: time runs again", () => {
    const f = begun();
    f.enter(held);
    expect(f.on).toBe(false);
  });

  it("ends as he leaves the special any other way, or takes a blow", () => {
    const f = begun();
    f.enter(idle);
    expect(f.on).toBe(false);
    const g = begun();
    g.enter({ anim: "a", rank: 1 });
    expect(g.on).toBe(false);
  });

  it("never lasts past LONGEST, whatever the move does", () => {
    const f = begun();
    for (let i = 1; i < LONGEST; i++) expect(f.tick()).toBe(true);
    expect(f.tick()).toBe(false);
    expect(f.on).toBe(false);
  });

  it("holds him on its share of the frames, evenly: half every other one, all every one, none at 0", () => {
    const over = (share: number) => {
      const f = begun();
      return Array.from({ length: 8 }, () => f.holds(share));
    };
    expect(over(50)).toEqual([false, true, false, true, false, true, false, true]);
    expect(over(100).every(Boolean)).toBe(true);
    expect(over(0).some(Boolean)).toBe(false);
  });
});
