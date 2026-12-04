import { describe, expect, it } from "vitest";
import { launchAt } from "./launch";

describe("launchAt", () => {
  it("is nothing at the fire and the full look at its end", () => {
    expect(launchAt(0, 30)).toEqual({ flare: 0, size: 0, reach: 0 });
    expect(launchAt(30, 30)).toEqual({ flare: 1, size: 1, reach: 1 });
    expect(launchAt(500, 30)).toEqual({ flare: 1, size: 1, reach: 1 });
  });

  it("opens the flare first, then swells the head at the hands before it sets off", () => {
    const early = launchAt(3, 30);
    expect(early.flare).toBeGreaterThan(early.size);
    const forming = launchAt(8, 30);
    expect(forming.size).toBeGreaterThan(0);
    expect(forming.reach).toBe(0);
  });

  it("only grows: no size or reach is ever taken back", () => {
    let last = launchAt(0, 30);
    for (let t = 1; t <= 30; t++) {
      const now = launchAt(t, 30);
      expect(now.size).toBeGreaterThanOrEqual(last.size);
      expect(now.reach).toBeGreaterThanOrEqual(last.reach);
      last = now;
    }
  });
});
