import { describe, expect, it } from "vitest";
import type { AuraStyle } from "./aura";
import { auraOfAll, laidOver } from "./auraUnion";

// a 2 by 2 drawing pivoted at its bottom left, and a 1 by 3 one pivoted at its bottom: one column of px each side of the pivot
const a = { drawn: () => true, w: 2, h: 2, anchor: [0, 2] as [number, number] };
const b = { drawn: () => true, w: 1, h: 3, anchor: [1, 3] as [number, number] };

describe("laidOver", () => {
  it("lays the drawings at their pivots: his px are those of any", () => {
    const all = laidOver([a, b]);
    expect([all.w, all.h, ...all.anchor]).toEqual([3, 3, 1, 3]);
    const rows = Array.from({ length: 3 }, (_, y) => Array.from({ length: 3 }, (_, x) => (all.drawn(x, y) ? "#" : ".")).join(""));
    expect(rows).toEqual(["#..", "###", "###"]);
  });
});

describe("auraOfAll", () => {
  const style: AuraStyle = { colours: ["#ffffff", "#ffff00"], smooth: 0, licks: { density: 0, low: 0, high: 0, up: 0 }, phases: 1, every: 1, swap: false, seed: 1 };

  it("fills with the field where some drawing has him, so the one shown leaves no hole", () => {
    const { px } = auraOfAll([a, b], style, 0);
    // b's px above a's: under a it is not him, and the aura covers it
    expect(px.some((p) => p.x === 0 && p.y === 0 && p.colour === "#ffffff")).toBe(true);
  });
});
