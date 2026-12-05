import { describe, expect, it } from "vitest";
import { FrameClock } from "./frameClock";

/** Game frames stepped on each of the monitor's frames, `ms` apart with a jitter. */
function cadence(ms: number, monitorFrames: number, jitter = 0.2): number[] {
  const clock = new FrameClock();
  const steps: number[] = [];
  for (let i = 0; i < monitorFrames; i++) {
    // deterministic jitter, either side of the true interval
    clock.pass(ms + jitter * Math.sin(i * 2.3));
    let n = 0;
    while (clock.take()) n++;
    steps.push(n);
  }
  return steps;
}

describe("FrameClock", () => {
  it("steps exactly every second frame of a 120Hz monitor, through its jitter", () => {
    const steps = cadence(1000 / 120, 240);
    expect(steps).toEqual(steps.map((_, i) => (i % 2 === 1 ? 1 : 0)));
  });

  it("steps exactly once on every frame of a 60Hz monitor, through its jitter", () => {
    expect(cadence(1000 / 60, 120)).toEqual(new Array(120).fill(1));
  });

  it("keeps 144Hz at exactly 60 game frames a second: the snap gains none", () => {
    const steps = cadence(1000 / 144, 144 * 10);
    expect(steps.reduce((a, b) => a + b, 0)).toBe(600);
  });

  it("pays a long lump back in whole frames", () => {
    const clock = new FrameClock();
    clock.pass(100);
    let n = 0;
    while (clock.take()) n++;
    expect(n).toBe(6);
  });

  it("owes nothing once told to forget", () => {
    const clock = new FrameClock();
    clock.pass(50);
    clock.forget();
    expect(clock.take()).toBe(false);
  });
});
