import { describe, expect, it } from "vitest";
import { KI_PER_RUSH, rushKi } from "./kiGain";
import { RUSH_DAMAGE } from "./rushSlots";

describe("rushKi", () => {
  it("pays a whole rush what it is tuned to, however its damage is split into blows", () => {
    const six = Array.from({ length: 6 }, () => RUSH_DAMAGE / 6);
    const four = [13, 12, 13, 12];
    const sum = (blows: number[]) => blows.reduce((n, d) => n + rushKi(d, KI_PER_RUSH), 0);
    expect(sum(six)).toBeCloseTo(KI_PER_RUSH);
    expect(sum(four)).toBeCloseTo(KI_PER_RUSH);
  });

  it("pays a heavier blow more", () => {
    expect(rushKi(14, KI_PER_RUSH)).toBeGreaterThan(rushKi(7, KI_PER_RUSH));
  });
});
