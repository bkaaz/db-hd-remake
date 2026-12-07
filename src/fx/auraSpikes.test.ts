import { describe, expect, it } from "vitest";
import { byHimOf, contourField } from "./auraContour";
import { distanceTo } from "../sprites/mask";
import { inSpike } from "./auraSpikes";

describe("inSpike", () => {
  it("is a triangle along its way, wide at its foot and drawn to a point", () => {
    // pointing straight up, 10 long, 3 wide at its foot
    expect(inSpike(0, -9, 0, -1, 10, 3)).toBe(true);
    expect(inSpike(2.5, -1, 0, -1, 10, 3)).toBe(true);
    expect(inSpike(2.5, -8, 0, -1, 10, 3)).toBe(false);
    expect(inSpike(0, 1, 0, -1, 10, 3)).toBe(false);
    expect(inSpike(0, -11, 0, -1, 10, 3)).toBe(false);
  });
});

describe("contour with spikes", () => {
  const W = 40, H = 60, m = new Uint8Array(W * H);
  for (let y = 25; y <= 45; y++) for (let x = 17; x <= 22; x++) m[y * W + x] = 1;
  const contour = (tall: number) => ({ size: 2, lift: 1, round: 0, flames: { tall: 0, width: 0.5, every: 1, curve: 1.5, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, spikes: { tall, width: 0.6, every: 1.5, up: 0.4, vary: 0.5 } });
  const count = (f: Uint8Array) => f.reduce((n, v) => n + v, 0);

  it("grow out of its edge", () => {
    expect(count(contourField(m, W, H, contour(3), [[20, 35]], 0, 3, 1))).toBeGreaterThan(count(contourField(m, W, H, contour(0), [[20, 35]], 0, 3, 1)));
  });

  it("are somewhere else each phase, as the cartridge's few pictures", () => {
    const at = (p: number) => [...contourField(m, W, H, contour(3), [[20, 35]], p, 3, 1)].join("");
    expect(at(1)).not.toEqual(at(0));
  });
});

describe("spikes by him", () => {
  const W = 40, H = 60, m = new Uint8Array(W * H);
  for (let y = 25; y <= 45; y++) for (let x = 17; x <= 22; x++) m[y * W + x] = 1;
  const contour = (on: boolean) => ({ size: 2, lift: 1, round: 0, flames: { tall: 0, width: 0.5, every: 1, curve: 1.5, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 }, byHim: { on, tall: 2, width: 0.5, every: 1.5, up: 0.4, vary: 0.3 } });

  it("grow off him, none farther than they are long", () => {
    const f = byHimOf(m, W, H, contour(true), 0, 1);
    const near = distanceTo(m, W, H);
    expect(f.some((v) => v === 1)).toBe(true);
    expect([...f.keys()].filter((i) => f[i]).every((i) => near[i] <= 2 * 2 + 2)).toBe(true);
  });

  it("are none when off", () => {
    expect(byHimOf(m, W, H, contour(false), 0, 1).some((v) => v === 1)).toBe(false);
  });
});
