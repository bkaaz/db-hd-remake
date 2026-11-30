import { describe, expect, it } from "vitest";
import type { StateDef } from "../entity/states";
import { AttackRest } from "./attackRest";

const state = (rests?: number): StateDef => ({ anim: "a", ...(rests !== undefined && { rests }) });

describe("AttackRest", () => {
  it("rests from leaving the last blow, for as many frames as it says", () => {
    const rest = new AttackRest();
    rest.enter(state(3));
    expect(rest.resting).toBe(false); // still in the blow
    rest.enter(state());
    expect(rest.resting).toBe(true);
    rest.tick();
    rest.tick();
    expect(rest.resting).toBe(true);
    rest.tick();
    expect(rest.resting).toBe(false);
  });

  it("starts over from a landing that says it too: the rest counts from the landing's end", () => {
    const rest = new AttackRest();
    rest.enter(state(3));
    rest.enter(state(3)); // the knee lands
    rest.tick();
    rest.tick();
    rest.enter(state()); // idle
    rest.tick();
    rest.tick();
    expect(rest.resting).toBe(true);
    rest.tick();
    expect(rest.resting).toBe(false);
  });

  it("never rests after a state that does not say so", () => {
    const rest = new AttackRest();
    rest.enter(state());
    rest.enter(state());
    expect(rest.resting).toBe(false);
  });

  it("says which attack it rests after, while it does: that one may not come again, another may", () => {
    const rest = new AttackRest();
    rest.enter({ anim: "a", rests: 2, restsAs: "smash_1" });
    rest.enter({ anim: "a" });
    expect(rest.from).toBe("smash_1");
    rest.tick();
    rest.tick();
    expect(rest.from).toBeUndefined();
  });
});
