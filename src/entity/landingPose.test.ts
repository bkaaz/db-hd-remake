import { describe, expect, it } from "vitest";
import { landingPose } from "./landingPose";

describe("landingPose", () => {
  const juggle = { fallAnim: "fall" };

  it("turns to the falling animation only in the last few px of a fall", () => {
    expect([landingPose(juggle, 40), landingPose(juggle, 16), landingPose(juggle, 3)]).toEqual([undefined, "fall", "fall"]);
  });

  it("turns to nothing while he rises, nor in a state with none for the fall", () => {
    expect(landingPose(juggle, undefined)).toBeUndefined();
    expect(landingPose({}, 3)).toBeUndefined();
    expect(landingPose(undefined, 3)).toBeUndefined();
  });
});
