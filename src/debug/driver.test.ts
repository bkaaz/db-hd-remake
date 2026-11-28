import { describe, expect, it } from "vitest";
import { AI_STANDING } from "../ai/brain";
import { NO_INPUT, type Entity, type WorldInput } from "../entity/entity";
import { driverOf, inputOf, type Driver, type Scripts } from "./driver";

const scripts: Scripts = { dummy: [{ name: "A1", does: ["attack 1", 3] }], ai: [{ name: "wait", steps: ["30"] }] };
const drive = (n: 1 | 2, control: "player" | "dummy" | "ai", script?: string) => driverOf(n, { control, script }, scripts, AI_STANDING, () => {});
const keys: WorldInput = { ...NO_INPUT, right: true };
const body = { facing: 1 } as Entity;
const frame = (autoplay: boolean) => ({ autoplay, pressed: keys, me: body, foe: null, frozen: false });

describe("driverOf", () => {
  it("says which script it cannot find", () => {
    expect(drive(2, "dummy", "nope")).toMatch(/no dummy script "nope"/);
    expect(drive(2, "ai", "nope")).toMatch(/no AI script "nope"/);
  });

  it("plays the dummy's standing rotation with no script named, and the AI its own choosing", () => {
    expect((drive(2, "dummy") as Driver).by).toBe("dummy");
    expect((drive(2, "ai") as Driver).by).toBe("ai");
  });
});

describe("inputOf", () => {
  it("gives the keyboard to player one alone; player two stands", () => {
    const player = drive(1, "player") as Driver;
    expect(inputOf(1, player, frame(true))).toBe(keys);
    expect(inputOf(2, player, frame(true))).toBe(NO_INPUT);
  });

  it("with autoplay off, hands player one back to the keyboard and holds player two still", () => {
    expect(inputOf(1, drive(1, "dummy", "A1") as Driver, frame(false))).toBe(keys);
    expect(inputOf(2, drive(2, "dummy", "A1") as Driver, frame(false))).toBe(NO_INPUT);
    expect(inputOf(2, drive(2, "ai") as Driver, frame(false))).toBe(NO_INPUT);
  });

  it("with autoplay on, plays the dummy's timeline", () => {
    expect(inputOf(2, drive(2, "dummy", "A1") as Driver, frame(true)).attack).toBe(true);
  });
});
