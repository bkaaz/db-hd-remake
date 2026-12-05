import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Random } from "./random";
import { Script } from "./script";
import type { Body, Sight } from "./sight";

const body = (more: Partial<Body> = {}): Body => ({
  x: 0, facing: 1, state: "stand", airborne: false, attacking: false, canHit: false, stunned: false, reacting: false,
  hits: 0, gone: false, lying: false, chaseable: false, flown: 0, ki: 60, ...more,
});
const sight = (foe: Partial<Body> = {}, me: Partial<Body> = {}): Sight => ({ me: body({ x: 100, ...me }), foe: body({ x: 300, ...foe }), landed: 0 });

/** The steps begun over `sights`, by the frame each began on — a plan taken as soon as it is offered and done at once. */
function run(steps: (string | number)[], sights: Sight[], helpless = () => false): string[] {
  const script = Script.from(steps);
  if (typeof script === "string") throw new Error(script);
  const r = new Random(1);
  const begun: string[] = [];
  sights.forEach((s, f) => {
    script.see(s);
    const step = script.next(s, r, helpless());
    if (step) begun.push(`${f} ${step.text}`);
  });
  return begun;
}

describe("Script", () => {
  it("says which step does not read, and why", () => {
    expect(Script.from(["reach: dance"])).toMatch(/"dance" is not a plan/);
    expect(Script.from(["soon: rush 2"])).toMatch(/"soon" is not something to wait for/);
    expect(Script.from(["combo fly"])).toMatch(/"fly" is not a route/);
    expect(Script.from([])).toMatch(/needs a step/);
  });

  it("begins a step only once he is in reach", () => {
    const sights = [400, 300, 150, 140].map((x) => sight({ x }));
    expect(run(["reach: rush 2"], sights)).toEqual(["2 reach: rush 2"]);
  });

  it("keeps a blow that happened while it waited, and uses it once", () => {
    const sights = [sight(), sight({ attacking: true, state: "rush_1" }), sight({ attacking: true, state: "rush_1" }), sight()];
    expect(run(["blow: guard 20", "blow: guard 20"], sights)).toEqual(["1 blow: guard 20"]);
  });

  it("stands once its steps are done", () => {
    expect(run(["30"], [sight(), sight(), sight()])).toEqual(["0 30"]);
  });

  it("sees him vanish, and itself sent flying", () => {
    expect(run(["vanish: counter reeling 10"], [sight(), sight({ gone: true })], () => true)).toEqual(["1 vanish: counter reeling 10"]);
    expect(run(["sent: guard 10"], [sight(), sight({}, { chaseable: true, state: "sent_off" })], () => true)).toEqual(["1 sent: guard 10"]);
  });

  it("goes round again at a loop", () => {
    expect(run(["30", "loop"], [sight(), sight(), sight()])).toEqual(["0 30", "1 30", "2 30"]);
  });

  it("begins nothing but an answer while helpless", () => {
    const hit = [sight({}, { hits: 0 }), sight({}, { hits: 1 })];
    expect(run(["rush 2"], hit, () => true)).toEqual([]);
    expect(run(["hit: counter reeling 10"], hit, () => true)).toEqual(["1 hit: counter reeling 10"]);
  });
});

describe("jump up", () => {
  it("jumps straight up, presses nothing, and is over once he is down again", () => {
    const script = Script.from(["jump up"]);
    if (typeof script === "string") throw new Error(script);
    const plan = script.next(sight(), new Random(1), false)!.plan;
    const up = plan.at(0, sight());
    expect(up).toEqual({ hold: ["up"] });
    expect(plan.at(20, sight({}, { airborne: true }))).toEqual({});
    expect(plan.at(40, sight())).toBeNull();
  });
});

describe("data/ai-scripts.json", () => {
  const { scripts } = JSON.parse(readFileSync("data/ai-scripts.json", "utf8")) as { scripts: { name: string; steps: (string | number)[] }[] };

  it.each(scripts.map((s) => [s.name, s] as const))("%s reads", (_, def) => {
    expect(typeof Script.from(def.steps)).toBe("object");
  });

  it("names each script once", () => {
    expect(new Set(scripts.map((s) => s.name)).size).toBe(scripts.length);
  });
});
