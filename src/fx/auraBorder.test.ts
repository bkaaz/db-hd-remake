import { describe, expect, it } from "vitest";
import { borderOf } from "./auraBorder";

// a ring of him 6 by 6 with a hole 2 by 2 in its middle, in a frame of 14
const W = 14, H = 14, body = new Uint8Array(W * H);
for (let y = 4; y < 10; y++) for (let x = 4; x < 10; x++) if (!(x >= 6 && x < 8 && y >= 6 && y < 8)) body[y * W + x] = 1;
const border = (o: Partial<{ on: boolean; width: number; round: number }>) => ({ on: true, width: 1, colour: "#ffffff", round: 0, ...o });
const at = (px: { x: number; y: number }[]) => new Set(px.map((p) => `${p.x},${p.y}`));

describe("borderOf", () => {
  it("lays `width` px round him and none on him", () => {
    const px = at(borderOf(body, W, H, 0, border({})));
    expect(px.has("3,6")).toBe(true);
    expect(px.has("2,6")).toBe(false);
    expect(px.has("4,4")).toBe(false);
    expect(at(borderOf(body, W, H, 0, border({ width: 2 }))).has("2,6")).toBe(true);
  });

  it("fills the holes in his drawing", () => {
    expect(at(borderOf(body, W, H, 0, border({}))).has("6,6")).toBe(true);
  });

  it("lays a second band of its own colour round the first", () => {
    const px = borderOf(body, W, H, 0, { ...border({ width: 2 }), outer: { width: 1, colour: "#ffff00" } });
    const at = (x: number, y: number) => px.find((p) => p.x === x && p.y === y)?.colour;
    expect(at(3, 6)).toBe("#ffffff");
    expect(at(2, 6)).toBe("#ffffff");
    expect(at(1, 6)).toBe("#ffff00");
    expect(at(0, 6)).toBeUndefined();
  });

  it("is nothing when off", () => {
    expect(borderOf(body, W, H, 0, border({ on: false }))).toEqual([]);
  });
});
