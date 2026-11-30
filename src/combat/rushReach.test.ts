import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { rushReach, withReach, type ReachAnim } from "./rushReach";

const hurt = { type: "hurt", x: -10, w: 20 };
/** A blow: 4 frames of wind-up, its box `reach` px ahead for 4, then 8 of stance. */
const blow = (reach: number): ReachAnim => ({
  steps: [
    { dur: 4, boxes: [hurt] },
    { dur: 4, boxes: [hurt, { type: "hit", x: 0, w: reach }] },
    { dur: 8, boxes: [hurt] },
  ],
});
const anims: Record<string, ReachAnim> = { long: blow(60), short: blow(30), stand: { steps: [{ dur: 10, boxes: [hurt] }] } };

function file(): StatesFile {
  return {
    initial: "idle",
    states: {
      idle: { anim: "stand" },
      reel: { anim: "stand", rank: 1, vel: [-1, 0] },
      rush_1: { anim: "long", onHit: "reel", hitstun: 30, cancelBy: 12, velAt: [[0, 0.5], [4, 0.5]] },
      rush_2: { anim: "short", onHit: "reel", hitstun: 30, cancelBy: 12, velAt: [[0, 0.5], [4, 0.5]] },
    },
  };
}
const line = ["rush_1", "rush_2"];

describe("rushReach", () => {
  it("says how far short the next blow falls when the first lands at its tip", () => {
    const side = { states: file(), anims };
    // landed 70 apart, his 60 on the body's 10; pushed 1 a frame, stepping 0.5: the short 30 cannot get there
    expect(rushReach(side, side, line, 26)[0].margin).toBeLessThan(0);
  });

  it("reaches him from close in", () => {
    const side = { states: file(), anims };
    expect(rushReach(side, side, line, 26, 20)[0].margin).toBeGreaterThanOrEqual(0);
  });
});

describe("withReach", () => {
  it("steps a blow that falls short faster through its own wind-up, just enough, however early or late it was pressed", () => {
    const f = file();
    const states = { ...f.states };
    withReach(f, states, anims, line, 26);
    const side = { states: { ...f, states }, anims };
    expect(rushReach(side, side, line, 26)[0].margin).toBeGreaterThanOrEqual(0);
    const [windup, hit] = states.rush_2.velAt!;
    expect(windup[1]).toBeGreaterThan(0.5);
    expect(hit).toEqual([4, 0.5]);
    expect(states.rush_1.velAt).toEqual(f.states.rush_1.velAt);
  });

  it("takes the worse of an early press and a late one", () => {
    // stepping in faster than he is pushed: the late press gains, the early one is the worse
    const f = file();
    f.states.rush_1.velAt = [[0, 0.5], [4, 3]];
    const side = { states: f, anims };
    const [link] = rushReach(side, side, line, 26);
    f.states.rush_1.cancelBy = 6; // a window that closes at once: early and late alike
    const [closed] = rushReach(side, side, line, 26);
    expect(link.margin).toBe(closed.margin);
  });

  it("leaves a line that already reaches as it is", () => {
    const f = file();
    f.states.rush_2.anim = "long";
    f.states.reel.vel = [0, 0]; // not pushed: the same reach and a step in always gets there
    const states = { ...f.states };
    withReach(f, states, anims, line, 26);
    expect(states.rush_1.velAt).toEqual([[0, 0.5], [4, 0.5]]);
  });
});
