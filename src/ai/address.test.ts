import { describe, expect, it } from "vitest";
import type { DebugRequest } from "../scene";
import { aiLine, aiSetupOf, aiStanding, reAi } from "./address";
import { AI_STANDING } from "./brain";

const base: DebugRequest = { scene: "debug", p1: "goku", p2: "goku", mode: 0 };

describe("the AI in the address", () => {
  it("plays the standing setup unless asked, and what is asked where it is", () => {
    expect(aiSetupOf(base)).toEqual(AI_STANDING);
    expect(aiSetupOf({ ...base, aidef: 90, aiseed: 7 })).toEqual({ ...AI_STANDING, defence: 90, seed: 7 });
  });

  it("leaves the address with a number set back to its standing value", () => {
    const asked = reAi(base, "aiatk", 80);
    expect(asked.aiatk).toBe(80);
    expect("aiatk" in reAi(asked, "aiatk", AI_STANDING.aggression)).toBe(false);
  });

  it("hands over the seed always, then what differs", () => {
    expect(aiLine(base)).toBe(`aiseed=${AI_STANDING.seed}`);
    expect(aiLine({ ...base, aiseed: 7, aisp: 0 })).toBe("aiseed=7 aisp=0");
  });

  it("puts every number but the seed back", () => {
    expect(aiStanding({ ...base, aiseed: 7, aidef: 90, aireact: 3 })).toEqual({ ...base, aiseed: 7 });
  });
});
