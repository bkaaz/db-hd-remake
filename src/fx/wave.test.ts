import { describe, expect, it } from "vitest";
import { ENERGY_BLUE, type Picture } from "./energy";
import { drawFlare } from "./flare";
import { drawShot } from "./shot";
import type { Flicker, Streaks } from "./streaks";
import { drawWave } from "./wave";

const streaks: Streaks = { style: "dash", density: 0.22, length: 9, speed: 3, dim: 0.32 };
const flicker: Flicker = { amount: 1, every: 2 };

const WHITE = ENERGY_BLUE.length - 1;
const at = (p: Picture, x: number, y: number) => p.pixels[y * p.width + x];
/** How many pixels of column `x` are drawn at all. */
const tall = (p: Picture, x: number) => {
  let n = 0;
  for (let y = 0; y < p.height; y++) if (at(p, x, y) > 0) n++;
  return n;
};
const mid = (p: Picture) => (p.height - 1) / 2;

describe("drawWave", () => {
  const look = { length: 160, body: 14, head: 22, streaks, flicker };
  const p = drawWave(look, 0).picture;

  it("reaches from the hands to the front of its head", () => {
    expect(p.width).toBeGreaterThanOrEqual(160);
    expect(tall(p, 0)).toBeGreaterThan(0);
    expect(tall(p, 159)).toBeGreaterThan(0);
  });

  it("is white along its middle and darker towards its rim", () => {
    expect(at(p, 80, mid(p))).toBe(WHITE);
    let y = 0;
    while (at(p, 80, y) === 0) y++;
    expect(at(p, 80, y)).toBeLessThan(WHITE);
  });

  it("opens from the hands, and the head swells past the body", () => {
    expect(tall(p, 2)).toBeLessThan(tall(p, 90));
    expect(tall(p, 160 - 22)).toBeGreaterThan(tall(p, 90));
  });

  it("draws a frame the same every time, and moves from one frame to the next", () => {
    expect(drawWave(look, 3).picture.pixels).toEqual(drawWave(look, 3).picture.pixels);
    expect(drawWave(look, 4).picture.pixels).not.toEqual(drawWave(look, 3).picture.pixels);
  });
});

describe("drawShot", () => {
  const p = drawShot({ tail: 120, ball: 10, streaks, flicker }, 0).picture;

  it("is a white ball at the front", () => {
    expect(at(p, 120, mid(p))).toBe(WHITE);
    expect(at(p, 125, mid(p))).toBe(WHITE);
  });

  it("trails a tail that thins to nothing behind it", () => {
    expect(tall(p, 0)).toBeLessThanOrEqual(2);
    expect(tall(p, 30)).toBeLessThan(tall(p, 100));
  });
});

describe("drawFlare", () => {
  const look = { half: 20, back: 30, forward: 0, rays: 24, speed: 1.5, open: 1 };

  it("stands as tall as the hands, white at them", () => {
    const { picture: p, hands } = drawFlare(look, 0);
    expect(at(p, hands[0], hands[1])).toBe(WHITE);
    expect(at(p, hands[0], hands[1] - 15)).toBeGreaterThan(0);
    expect(at(p, hands[0] + 8, hands[1])).toBe(0);
  });

  it("throws its rays back, behind the hands", () => {
    const { picture: p, hands } = drawFlare(look, 0);
    let behind = 0;
    for (let y = 0; y < p.height; y++) for (let x = 0; x < hands[0] - 6; x++) if (at(p, x, y) > 0) behind++;
    expect(behind).toBeGreaterThan(10);
  });

  it("throws a share of them forward, along the wave", () => {
    const ahead = (forward: number) => {
      const { picture: p, hands } = drawFlare({ ...look, forward }, 0);
      let n = 0;
      for (let y = 0; y < p.height; y++) for (let x = hands[0] + 6; x < p.width; x++) if (at(p, x, y) > 0) n++;
      return n;
    };
    expect(ahead(0)).toBe(0);
    expect(ahead(0.5)).toBeGreaterThan(10);
  });

  it("is nothing before it opens", () => {
    expect(drawFlare({ ...look, open: 0 }, 0).picture.pixels.every((v) => v === 0)).toBe(true);
  });
});

describe("a head still at the hands", () => {
  it("is never drawn behind them, where the arms are", () => {
    expect(drawWave({ length: 10, body: 4, head: 10, streaks, flicker }, 0).hands[0]).toBe(0);
    expect(drawShot({ tail: 0, ball: 8, streaks, flicker }, 0).hands[0]).toBe(0);
  });
});
