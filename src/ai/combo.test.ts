import { describe, expect, it } from "vitest";
import { combo } from "./combo";
import type { Body, Sight } from "./sight";

const body = (more: Partial<Body> = {}): Body => ({
  x: 0, facing: 1, state: "stand", airborne: false, attacking: false, canHit: false, stunned: false, reacting: false,
  hits: 0, gone: false, lying: false, chaseable: false, flown: 0, ki: 60, ...more,
});

/** The buttons the route pressed, frame by frame, its blows landing on the frames `lands` lists. */
function presses(beats: Parameters<typeof combo>[1], frames: number, lands: number[], foe: (f: number) => Partial<Body> = () => ({})) {
  const plan = combo("test", beats);
  const out: string[] = [];
  for (let f = 0; f < frames; f++) {
    const landed = lands.filter((l) => l <= f).length;
    const hands = plan.at(f, { me: body(), foe: body(foe(f)), landed } as Sight);
    if (!hands) return [...out, "over"];
    for (const p of hands.press ?? []) out.push(`${f} ${[...(hands.hold ?? []), p].join("+")}`);
  }
  return out;
}

describe("combo", () => {
  it("stops at the first blow that lands nothing", () => {
    expect(presses([{ blow: "attack" }, { blow: "attack" }, { blow: "smash", dirs: ["fwd"] }], 100, [])).toEqual(["0 attack", "over"]);
  });

  it("presses each next beat only once the last one landed", () => {
    expect(presses([{ blow: "attack" }, { blow: "attack" }, { blow: "smash", dirs: ["fwd"] }], 100, [6, 20])).toEqual(["0 attack", "6 attack", "20 fwd+smash", "over"]);
  });

  it("does not take a second hit of the same blow for the next beat's", () => {
    expect(presses([{ blow: "attack" }, { blow: "attack" }, { blow: "smash" }], 30, [6, 8])).toEqual(["0 attack", "6 attack"]);
  });

  it("chases with RB only while he flies", () => {
    const out = presses([{ blow: "attack" }, { chase: true }], 20, [6], (f) => ({ chaseable: f >= 12 }));
    expect(out.filter((p) => p.includes("boost")).map((p) => Number(p.split(" ")[0]))).toEqual([12, 15, 18]);
  });
});
