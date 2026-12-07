import { describe, expect, it } from "vitest";
import { auraOf, auraPhase, shapeOf, type AuraStyle } from "./aura";

/** A 10 by 20 body standing in a 20 by 30 drawing. */
const W = 20, H = 30;
const drawn = (x: number, y: number) => x >= 5 && x < 15 && y >= 8 && y < 28;
const style: AuraStyle = { colours: ["#ffffff", "#00ffff"], smooth: 0, licks: { density: 0.6, low: 2, high: 5, up: 1 }, phases: 2, every: 4, swap: true, seed: 1 };
const at = (px: { x: number; y: number }[]) => new Set(px.map((p) => `${p.x},${p.y}`));

describe("auraOf", () => {
  it("lays an outline round him, its colours from him outwards, never on him", () => {
    const aura = auraOf(drawn, W, H, { ...style, licks: { ...style.licks, density: 0 } }, 0);
    for (const p of aura) expect(drawn(p.x, p.y)).toBe(false);
    const colourAt = (x: number, y: number) => aura.find((p) => p.x === x && p.y === y)?.colour;
    expect(colourAt(4, 15)).toBe("#ffffff");
    expect(colourAt(3, 15)).toBe("#00ffff");
    expect(colourAt(2, 15)).toBeUndefined();
  });

  it("raises licks of flame above him, from the outline's top, none below", () => {
    const plain = at(auraOf(drawn, W, H, { ...style, licks: { ...style.licks, density: 0 } }, 0));
    const licked = auraOf(drawn, W, H, style, 0).filter((p) => !plain.has(`${p.x},${p.y}`));
    expect(licked.length).toBeGreaterThan(0);
    // above his top, at most as tall as `high` past the outline
    for (const p of licked) {
      expect(p.y).toBeLessThan(8 - 2);
      expect(p.y).toBeGreaterThanOrEqual(8 - 2 - 5);
    }
  });

  it("moves its licks and swaps its colours from one phase to the next", () => {
    const one = auraOf(drawn, W, H, style, 0), two = auraOf(drawn, W, H, style, 1);
    expect(at(one)).not.toEqual(at(two));
    expect(two.find((p) => p.x === 4 && p.y === 15)?.colour).toBe("#00ffff");
  });
});

describe("auraPhase", () => {
  it("goes round its phases, `every` frames each", () => {
    expect([0, 3, 4, 7, 8].map((f) => auraPhase(style, f))).toEqual([0, 0, 1, 1, 0]);
  });
});

describe("auraOf, big", () => {
  const big: AuraStyle = { ...style, swap: false, big: { spread: 4, round: 2, flames: { count: 12, tall: 4, wide: 0.08, rise: 1 }, rim: 1 } };
  const aura = auraOf(drawn, W, H, big, 0);

  it("stands off him a field of light, rimmed in the second colour, never on him", () => {
    for (const p of aura) expect(drawn(p.x, p.y)).toBe(false);
    // beside him, within the spread: the field's colour
    expect(aura.find((p) => p.x === 2 && p.y === 18)?.colour).toBe("#ffffff");
    expect(aura.some((p) => p.colour === "#00ffff")).toBe(true);
  });

  it("tears its edge into flames reaching past the spread, tallest above him", () => {
    const above = Math.min(...aura.map((p) => p.y));
    const below = Math.max(...aura.map((p) => p.y));
    expect(8 - above).toBeGreaterThan(4);
    expect(8 - above).toBeGreaterThan(below - 27);
  });

  it("moves its flames from one phase to the next", () => {
    expect(at(auraOf(drawn, W, H, big, 1))).not.toEqual(at(aura));
  });
});

describe("shapeOf", () => {
  it("is what is drawn but the colours the style leaves out: his shadow", () => {
    // a 2 by 1 sheet: him (#ff0000), then the shadow (#6040a8)
    const sheet = { width: 2, height: 1, data: new Uint8Array([255, 0, 0, 255, 0x60, 0x40, 0xa8, 255]) };
    const shape = shapeOf(sheet, { x: 0, y: 0 }, { ...style, ignore: ["#6040a8"] });
    expect([shape(0, 0), shape(1, 0)]).toEqual([true, false]);
    expect(shapeOf(sheet, { x: 0, y: 0 }, style)(1, 0)).toBe(true);
  });
});
