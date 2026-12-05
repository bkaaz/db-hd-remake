import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StatesFile, Transition } from "../entity/states";
import { beamFrom, beamOf, chargeOf } from "./beam";
import { RUSH, type RushFile } from "./rushSlots";

/**
 * A finished fighter's kit, whole: what every fighter tuned under the new
 * rules has (`combat.md`, The buttons), so the next one ported cannot ship
 * without it — Vegeta's and Vegetto's beams lacked RB and the rush's way in
 * until noticed in play. A finished fighter is one with a `basics.json`.
 */

const dir = "data/entities";
const read = <T>(name: string, file: string): T => JSON.parse(readFileSync(`${dir}/${name}/${file}`, "utf8")) as T;
const finished = readdirSync(dir).filter((n) => existsSync(`${dir}/${n}/basics.json`));

/** The blows his rush.json must pick: A1–A6, S0, S1, S3 (S2 is his own, `back`). */
const PICKED = [...RUSH, "smash", "smash_1", "smash_3"];
/** The Smashes that charge. */
const CHARGED = ["smash", "smash_1", "smash_3"];
/** Sprite px ahead of him a beam's head may come out at most: Goku's 36. */
const BEAM_HEAD = 40;
/** What the ultimate, down + Ki, costs. */
const ULTIMATE = 30;

/** A blow's steps as his animations.json has them: how long, whether they strike, what they sound. */
type Steps = { steps: { dur: number; sfx?: number[]; boxes?: { type: string }[] }[] };

/**
 * The step its first strike is on, and the step its first sound is on, from
 * where the state starts its animation (`startsAt`): a swing heard after the
 * blow lands is a swing out of time (Freeza's and Goku's spike, 2026-12-03).
 */
function swingAndStrike(anim: Steps, startsAt = 0): { strike: number; swing: number } {
  let t = 0;
  const played = anim.steps.filter((st) => (t += st.dur) > startsAt);
  return { strike: played.findIndex((st) => st.boxes?.some((b) => b.type === "hit")), swing: played.findIndex((st) => (st.sfx ?? []).length > 0) };
}

const words = (t: Transition): string[] => [t.when].flat().filter((w) => !w.startsWith("!resting"));
/** Where standing he goes on exactly these words, none where he does not. */
function standing(states: StatesFile, ...asked: string[]): string | undefined {
  return (states.states.idle?.transitions ?? []).find((t) => words(t).join() === asked.join())?.to;
}

it("finds the finished fighters", () => {
  expect(finished).toEqual(expect.arrayContaining(["goku", "gohan", "vegeta", "vegetto"]));
});

describe.each(finished)("%s's kit", (name) => {
  const rush = read<RushFile>(name, "rush.json");
  const states = read<StatesFile>(name, "states.json");
  const anims = read<Record<string, Steps>>(name, "animations.json");

  it("picks every blow of the rush and the Smashes, and a back + S of his own", () => {
    expect(Object.keys(rush.picks).sort()).toEqual(expect.arrayContaining(PICKED.sort()));
    expect(rush.back, "back + S").toBeTruthy();
    expect(states.states[rush.back!], rush.back).toBeDefined();
  });

  it("charges S0, S1 and S3, and S0's full charge cries out", () => {
    // a charge is its ender's name alone where it keeps every default
    const charges = (rush.charge ?? []).map((c) => (typeof c === "string" ? { ender: c } : c));
    expect(charges.map((c) => c.ender)).toEqual(expect.arrayContaining(CHARGED));
    expect(charges.find((c) => c.ender === "smash")?.fullCry, "S0's fullCry").toBeTruthy();
  });

  it("has X0, X1, X2 and the ultimate standing", () => {
    expect(standing(states, "pressed:blast"), "X0").toBeDefined();
    expect(beamOf(states.states), "X1").toBeDefined();
    expect(standing(states, "held:back", "!held:down", "!held:up", "pressed:blast"), "X2").toBeDefined();
    // every word of it, in any order, among others of his own (Cell's held:charge)
    const down = ["held:down", "!held:fwd", "!held:back", "pressed:blast"];
    const ultimate = (states.states.idle?.transitions ?? []).find((t) => down.every((w) => words(t).includes(w)))?.to;
    expect(ultimate, "down + Ki").toBeDefined();
    expect(states.states[ultimate!]?.cost).toBe(ULTIMATE);
  });

  it("goes into X1 off every blow of the rush, and RB boosts it where it charges", () => {
    const beam = beamOf(states.states)!;
    for (const blow of RUSH) expect(states.states[blow]?.transitions, blow).toContainEqual(beamFrom(beam));
    // one let go of at once, Freeza's Jubaku Ha, has nothing to boost (ADR 0097)
    const charge = chargeOf(states.states, beam);
    if (charge.frames > 0) expect(states.states[charge.states[0]]?.boosts, `${beam}'s RB`).toBeDefined();
  });

  it("swings his chases' blows and his counter before they strike", () => {
    for (const blow of ["smash_1_chase", "smash_1_chase_down", "counter_strike"]) {
      const def = states.states[blow];
      if (!def) continue;
      const { strike, swing } = swingAndStrike(anims[def.anim]!, def.startsAt);
      if (swing >= 0) expect(swing, `${blow} (${def.anim}): its swing's step`).toBeLessThanOrEqual(strike);
    }
  });

  it("puts a beam's head out at his hands, where a body touching him is struck", () => {
    // only the head strikes: Cell's came out 72 px ahead, past a body that close (2026-12-04)
    for (const [name, def] of Object.entries(states.states)) {
      if (def.fires?.with?.[0]?.at) expect(def.fires.at[0], `${name}'s head`).toBeLessThanOrEqual(BEAM_HEAD);
    }
  });
});
