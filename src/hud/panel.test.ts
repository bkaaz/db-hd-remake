import { describe, expect, it } from "vitest";
import { panelLook } from "./panel";
import { FLASH_BELOW } from "./health";

const at = { shown: 250, ki: 0.5, fatigue: 0.3, frame: 0 };

describe("panelLook", () => {
  it("looks the same when ki moves by less than a row of its bar — the refill's sliver a frame", () => {
    expect(panelLook({ ...at, ki: 0.5 + 0.001 })).toEqual(panelLook(at));
  });

  it("looks different once ki fills another row", () => {
    expect(panelLook({ ...at, ki: 0.5 + 1 / 48 })).not.toEqual(panelLook(at));
  });

  it("looks the same as health drains by less than a pixel, different by more", () => {
    expect(panelLook({ ...at, shown: 250.4 })).toEqual(panelLook(at));
    expect(panelLook({ ...at, shown: 240 })).not.toEqual(panelLook(at));
  });

  it("ignores the frame while the last layer is not flashing, and follows it when it is", () => {
    expect(panelLook({ ...at, frame: 999 })).toEqual(panelLook(at));
    const low = { ...at, shown: FLASH_BELOW - 1 };
    const looks = Array.from({ length: 60 }, (_, frame) => JSON.stringify(panelLook({ ...low, frame })));
    expect(new Set(looks).size).toBeGreaterThan(1);
  });
});
