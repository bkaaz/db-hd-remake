import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { labelOf, picksLine, picksOf, readPicks, writePicks } from "./rushAddress";

const anims = { m90: 1, m92: 1, m93: 1 };
const types = { knockback: 1, down: 1 };

describe("the picks in words", () => {
  it("names Attack's slots A1–A4, Smash alone S0 and Smash's enders S1–S3", () => {
    expect([labelOf("rush_1"), labelOf("rush_1_close"), labelOf("rush_4"), labelOf("smash"), labelOf("smash_1"), labelOf("smash_3")]).toEqual(["A1", "A1c", "A4", "S0", "S1", "S3"]);
    expect(readPicks("S0=m93", anims, types)).toEqual({ smash: { anim: "m93" } });
  });

  it("writes them for the address and reads them back", () => {
    const picks = { rush_1: { anim: "m90" }, rush_1_close: { anim: "m92" }, rush_2: { anim: "m92" }, smash_1: { anim: "m93", type: "knockback" } };
    expect(writePicks(picks)).toBe("A1=m90,A1c=m92,A2=m92,S1=m93:knockback");
    expect(readPicks(writePicks(picks), anims, types)).toEqual(picks);
  });

  it("carries a pick's lunge and push in the address and the line, with or without its type", () => {
    const picks = { rush_2: { anim: "m92", lunge: 5 }, rush_5: { anim: "m90", type: "down", pushes: -3 } };
    expect(writePicks(picks)).toBe("A2=m92:lunge5,A5=m90:down:pushes-3");
    expect(readPicks(writePicks(picks), anims, types)).toEqual(picks);
    expect(picksLine("gohan", picks)).toBe("gohan: A2 m92 lunge5, A5 m90 down pushes-3");
  });

  it("says what is wrong with one: the slot, the animation, the effect", () => {
    expect(readPicks("A7=m90", anims, types)).toMatch(/no slot "A7"/);
    expect(readPicks("A1=m99", anims, types)).toMatch(/no animation m99/);
    expect(readPicks("S1=m93:fly", anims, types)).toMatch(/no hit type fly/);
  });

  it("gives the line to hand over", () => {
    expect(picksLine("goku", { rush_1: { anim: "m90" }, smash_2: { anim: "m93", type: "down" } })).toBe("goku: A1 m90, S2 m93 down");
    expect(picksLine("goku", { rush_1: { anim: "m90" } }, 1.2)).toBe("goku: A1 m90 · tempo 120%");
  });
});

describe("picksOf", () => {
  it("is rush_1 and every slot a cancel of the rush leads to, each taken as its state says", () => {
    const file: StatesFile = {
      initial: "idle",
      states: {
        rush_1: { anim: "m90", transitions: [{ when: ["cancelable", "pressed:attack"], to: "rush_2" }, { when: ["cancelable", "pressed:smash"], to: "smash_1" }] },
        rush_2: { anim: "m92", transitions: [{ when: "animEnd", to: "idle" }] },
        rush_3: { anim: "m94", transitions: [] },
        smash_1: { anim: "m93", type: "down", transitions: [] },
      },
    };
    expect(picksOf(file)).toEqual({ rush_1: { anim: "m90" }, rush_2: { anim: "m92" }, smash_1: { anim: "m93", type: "down" } });
    const close: StatesFile = {
      ...file,
      states: { ...file.states, idle: { anim: "m00", transitions: [{ when: ["pressed:attack", "close:attack"], to: "rush_1_close" }] }, rush_1_close: { anim: "m93", transitions: [] } },
    };
    expect(picksOf(close).rush_1_close).toEqual({ anim: "m93" });
  });

  it("takes no type the rule gave for a pick, so a new last blow takes the knockback over from the old one", () => {
    const file: StatesFile = {
      initial: "idle",
      states: {
        rush_1: { anim: "m90", type: "flinch", transitions: [{ when: ["cancelable", "pressed:attack"], to: "rush_2" }] },
        rush_2: { anim: "m92", type: "knockback", transitions: [{ when: "animEnd", to: "idle" }] },
        smash_1: { anim: "m93", type: "knockback", transitions: [] },
      },
    };
    expect(picksOf(file)).toEqual({ rush_1: { anim: "m90" }, rush_2: { anim: "m92" } });
    // a wind-up faster than the rush's step, and a push, are the pick's own
    file.states.rush_1.velAt = [[0, 1.1875], [6, 0.625]];
    file.states.rush_2.velAt = [[0, 5], [6, 0.625]];
    file.states.rush_2.pushes = -3;
    expect(picksOf(file).rush_2).toEqual({ anim: "m92", lunge: 5, pushes: -3 });
    expect(picksOf(file).rush_1).toEqual({ anim: "m90" });
    // one the rule would not give is the owner's, and kept
    file.states.rush_1.type = "heavy";
    expect(picksOf(file).rush_1).toEqual({ anim: "m90", type: "heavy" });
  });
});
