import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { rushReach, thrownPast, withReach, type ReachAnim } from "./rushReach";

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

  it("steps in to reach the foe it is given, not himself: one pushed further is further to reach", () => {
    const f = file();
    f.states.rush_2.anim = "long";
    const self = { ...f.states };
    withReach(f, self, anims, line, 26);
    // the foe reels back three times as fast as he does
    const pushed = file();
    pushed.states.reel.vel = [-3, 0];
    const foe = { states: pushed, anims };
    const against = { ...f.states };
    withReach(f, against, anims, line, 26, foe);
    expect(rushReach({ states: { ...f, states: against }, anims }, foe, line, 26)[0].margin).toBeGreaterThanOrEqual(0);
    expect(against.rush_2.velAt![0][1]).toBeGreaterThan(self.rush_2.velAt![0][1]);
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

describe("thrownPast", () => {
  /** The line with its last blow sending him into `reaction`, and the reactions a bounce needs. */
  function thrown(reaction: string): StatesFile {
    const f = file();
    f.states.rush_2.onHit = reaction;
    f.states.blown = { anim: "stand", launch: [-5, -5] };
    f.states.driven = { anim: "stand", launch: [-3, 3.5], transitions: [{ when: "landed", to: "driven_up" }] };
    f.states.driven_up = { anim: "stand", launch: [-5, -5] };
    f.states.sunk = { anim: "stand", launch: [-3, 3.5] };
    return f;
  }
  const past = (reaction: string) => thrownPast({ states: thrown(reaction), anims }, { states: thrown(reaction), anims }, line, 26, 0.5);

  it("counts a blow that drives him into the floor as the flight he bounces off it into", () => {
    expect(past("driven")).toBe(past("blown"));
  });

  it("has nothing to count for one driven down with no bounce", () => {
    expect(past("sunk")).toBeNull();
  });
});
