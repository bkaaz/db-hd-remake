import { describe, expect, it } from "vitest";
import { framesPlayed, leftMove, moveOfAnim, movesHeld, landsHeld, thrownOver } from "./thrownIn";

describe("thrownIn", () => {
  it("reads the move from an exported animation and its parts", () => {
    expect([moveOfAnim("mac"), moveOfAnim("mac_2"), moveOfAnim("punch")]).toEqual(["ac", "ac", "punch"]);
  });

  it("keeps a bolt through every part of the move it went out in, and no further", () => {
    const moves = movesHeld(true, "mab");
    expect([leftMove(moves, "mab_2"), leftMove(moves, "m00")]).toEqual([false, true]);
  });

  it("ends a bolt whose thrower is held, though his pose is still the move's", () => {
    expect(leftMove(movesHeld(true, "mab"), "mab_2", true)).toBe(true);
  });

  it("keeps Final Flash's head through ac and its hold b5 ($0F:BE66)", () => {
    const moves = movesHeld(["ac", "b5"], "mac_2");
    expect([leftMove(moves, "mb5"), leftMove(moves, "mac_2"), leftMove(moves, "m00")]).toEqual([false, false, true]);
  });

  it("stills a bolt in a pause, but one held up by his move keeps up with his boost", () => {
    expect(framesPlayed(false, false, true, 0)).toBe(1);
    expect(framesPlayed(true, true, false, 0)).toBe(1);
    expect(framesPlayed(true, false, false, 4)).toBe(0);
    expect(framesPlayed(true, false, true, 4)).toBe(4);
    expect(framesPlayed(true, false, true, 0)).toBe(0);
  });

  it("throws the ball held at his hands with one of its name he puts out, and nothing else", () => {
    const held = { name: "ball", owner: "buu", thrownIn: ["ae"] };
    expect(thrownOver(held, "ball", "buu")).toBe(true);
    expect(thrownOver({ ...held, thrownIn: null }, "ball", "buu")).toBe(false);
    expect(thrownOver(held, "other", "buu")).toBe(false);
    expect(thrownOver(held, "ball", "goku")).toBe(false);
  });

  it("ends his move where a shot held by it lands, not one flown free of it since", () => {
    expect(landsHeld(["b4"], ["b4"])).toBe(true);
    expect(landsHeld(["b4"], undefined)).toBe(false);
    expect(landsHeld(null, ["b4"])).toBe(false);
  });
});
