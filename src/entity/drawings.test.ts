import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generatedFighters } from "../rom/fighterStates";

/**
 * Every step of a fighter's animations draws something his sheet has: a key
 * `frames.json` lacks plays nothing, and the move it opens never starts
 * (Gotenks's back + Ki drawn up through `199_0,-2`, 2026-12-05) — while the
 * states, which name animations and not drawings, validate.
 */
describe.each(generatedFighters())("%s's animations", (name) => {
  it("draw only what his frames.json has", () => {
    const anims = JSON.parse(readFileSync(`data/entities/${name}/animations.json`, "utf8")) as Record<string, { steps: { frame: string }[] }>;
    const frames = JSON.parse(readFileSync(`data/entities/${name}/frames.json`, "utf8")) as Record<string, unknown>;
    const missing = Object.entries(anims).flatMap(([anim, { steps }]) => steps.filter((s) => !(s.frame in frames)).map((s) => `${anim}: ${s.frame}`));
    expect(missing).toEqual([]);
  });
});
