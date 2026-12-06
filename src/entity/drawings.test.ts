import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generatedFighters } from "../rom/fighterStates";

/**
 * Every step of a fighter's animations draws something his sheet has: a key
 * `frames.json` lacks plays nothing, and the move it opens never starts
 * (Gotenks's back + Ki drawn up through `199_0,-2`, 2026-12-05) — while the
 * states, which name animations and not drawings, validate. A drawing of
 * ours (`drawings.json`, ADR 0098) counts where the one it is made from does.
 */
describe.each(generatedFighters())("%s's animations", (name) => {
  it("draw only what his frames.json has, or his drawings.json makes from it", () => {
    const anims = JSON.parse(readFileSync(`data/entities/${name}/animations.json`, "utf8")) as Record<string, { steps: { frame: string }[] }>;
    const frames = JSON.parse(readFileSync(`data/entities/${name}/frames.json`, "utf8")) as Record<string, unknown>;
    const ours = `data/entities/${name}/drawings.json`;
    const drawings = existsSync(ours) ? (JSON.parse(readFileSync(ours, "utf8")) as Record<string, { from: string }>) : {};
    for (const [id, d] of Object.entries(drawings)) if (d.from in frames) frames[id] = true;
    const missing = Object.entries(anims).flatMap(([anim, { steps }]) => steps.filter((s) => !(s.frame in frames)).map((s) => `${anim}: ${s.frame}`));
    expect(missing).toEqual([]);
  });
});
