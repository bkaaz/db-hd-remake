import { describe, expect, it } from "vitest";
import { contourField } from "./auraContour";
import { inSpike, spikesOnHim } from "./auraSpikes";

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

describe("spikesOnHim", () => {
  const W = 40, H = 60, body = new Uint8Array(W * H);
  for (let y = 15; y <= 45; y++) for (let x = 12; x <= 27; x++) body[y * W + x] = 1;
  const spikes = { tall: 4, width: 1.2, every: 3, up: 0.5, vary: 0.3, density: 3 };
  const marks = spikesOnHim(body, W, H, spikes, 2, [20, 45], 1, 4, 1);

  it("grows from him and may reach past him", () => {
    expect(marks.some((v) => v > 0)).toBe(true);
    expect([...marks.keys()].some((i) => marks[i] && !body[i])).toBe(true);
  });

  it("has edges and cores, two colours", () => {
    expect(marks.some((v) => v === 1)).toBe(true);
    expect(marks.some((v) => v === 2)).toBe(true);
  });
});

describe("spikesOnHim, where they stand", () => {
  const W = 60, H = 80, body = new Uint8Array(W * H);
  for (let y = 10; y < 70; y++) for (let x = 10; x < 50; x++) body[y * W + x] = 1;
  const at = (density: number, phase = 1) => spikesOnHim(body, W, H, { tall: 3, width: 0.3, every: 3, up: 1, vary: 0, density }, 1, [30, 69], phase, 4, 1);
  const count = (m: Uint8Array) => m.reduce((n, v) => n + (v ? 1 : 0), 0);

  it("more of them the denser", () => {
    expect(count(at(6))).toBeGreaterThan(count(at(2)));
    expect(count(at(0))).toBe(0);
  });

  it("stand anywhere, not in rows and columns: their roots' columns many and uneven", () => {
    // straight up, 1 px wide: each spike's column is its root's
    const m = at(3);
    const columns = new Set<number>();
    for (let i = 0; i < W * H; i++) if (m[i]) columns.add(i % W);
    expect(columns.size).toBeGreaterThan(20);
  });
});

describe("spikesOnHim, in time", () => {
  const W = 60, H = 80, body = new Uint8Array(W * H);
  for (let y = 10; y < 70; y++) for (let x = 10; x < 50; x++) body[y * W + x] = 1;
  const at = (phase: number) => spikesOnHim(body, W, H, { tall: 6, width: 0.3, every: 3, up: 1, vary: 0, density: 1 }, 1, [30, 69], phase, 8, 1);
  const columns = (m: Uint8Array) => new Set([...m.keys()].filter((i) => m[i]).map((i) => i % W));

  it("stand where they stood, growing and dying back there: their columns from one phase to the next are mostly the same", () => {
    const [a, b] = [columns(at(2)), columns(at(3))];
    const both = [...a].filter((c) => b.has(c)).length;
    expect(both).toBeGreaterThan(0.6 * Math.min(a.size, b.size));
  });

  it("are not the same picture from one phase to the next", () => {
    expect([...at(2)].join("")).not.toEqual([...at(3)].join(""));
  });
});

describe("spikesOnHim, rising", () => {
  it("each rises as it lives: its foot higher from one phase to the next, but once a round", () => {
    // one px of him, a spike there
    const W = 40, H = 80, body = new Uint8Array(W * H);
    body[60 * W + 20] = 1;
    const foot = (phase: number) => {
      const m = spikesOnHim(body, W, H, { tall: 4, width: 0.5, every: 3, up: 1, vary: 0, density: 100, rise: 10 }, 1, [20, 60], phase, 8, 1);
      const ys = [...m.keys()].filter((i) => m[i]).map((i) => Math.floor(i / W));
      return ys.length ? Math.max(...ys) : null;
    };
    const feet = Array.from({ length: 8 }, (_, p) => foot(p)).filter((y): y is number => y !== null);
    let up = 0;
    for (let k = 1; k < feet.length; k++) if (feet[k] < feet[k - 1]) up++;
    expect(up).toBeGreaterThanOrEqual(feet.length - 2);
  });
});
