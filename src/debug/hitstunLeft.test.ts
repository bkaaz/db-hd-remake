import { describe, expect, it } from "vitest";
import { HitstunLeft } from "./hitstunLeft";

describe("HitstunLeft", () => {
  it("is the hitstun left as a share of what the blow gave", () => {
    const w = new HitstunLeft();
    expect(w.follow(20)).toBe(1);
    expect(w.follow(15)).toBe(0.75);
    expect(w.follow(5)).toBe(0.25);
  });

  it("is empty when he is free", () => {
    const w = new HitstunLeft();
    w.follow(10);
    expect(w.follow(0)).toBe(0);
    expect(new HitstunLeft().follow(0)).toBe(0);
  });

  it("starts over full on the next blow, however much of the last was left", () => {
    const w = new HitstunLeft();
    w.follow(26);
    w.follow(10);
    expect(w.follow(23)).toBe(1);
    expect(w.follow(23 - 23 / 2)).toBe(0.5);
  });
});
