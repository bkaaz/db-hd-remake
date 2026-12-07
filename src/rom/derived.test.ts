import { describe, expect, it } from "vitest";
import type { Rgba } from "../sprites/png";
import { addDrawings, madeOver } from "./derived";

/** An indexed sheet from rows of digits: a digit is a colour index, `.` nothing. */
function sheet(rows: string[]): Rgba {
  const width = rows[0].length, height = rows.length;
  const data = new Uint8Array(width * height * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== "." && data.set([Number(c), 0, 0, 255], (y * width + x) * 4)));
  return { width, height, data };
}
const rows = (img: Rgba) => Array.from({ length: img.height }, (_, y) => Array.from({ length: img.width }, (_, x) => (img.data[(y * img.width + x) * 4 + 3] ? String(img.data[(y * img.width + x) * 4]) : ".")).join(""));

describe("madeOver", () => {
  const frame = (s: Rgba) => ({ x: 0, y: 0, w: s.width, h: s.height, anchor: [0, 0] as [number, number] });

  it("takes the aura away round him and keeps what is on him", () => {
    // 1 is the aura: all round him, and inside him once
    const s = sheet(["1111111", "1155511", "1151511", "1155511", "1111111"]);
    expect(rows(madeOver(s, frame(s), { from: "a", drop: [1] }))).toEqual([".......", "..555..", "..515..", "..555..", "......."]);
  });

  it("lays an even outline round him, its colours from him outwards, its corners round, where the aura was or nothing was", () => {
    const s = sheet([".......", ".1.....", "...5...", "...5...", "......."]);
    expect(rows(madeOver(s, frame(s), { from: "a", drop: [1], outline: [7, 8] }))).toEqual(["..888..", ".87778.", ".87578.", ".87578.", ".87778."]);
  });

  it("rounds over a notch in his shape narrower than `smooth`, filling it with the outline's first colour", () => {
    // two spikes of hair, 3 px apart, on his head
    const s = sheet([".............", "...5...5.....", "...5...5.....", "...5...5.....", "...55555.....", "...55555.....", "............."]);
    const ragged = rows(madeOver(s, frame(s), { from: "a", drop: [], outline: [7] }));
    const smooth = rows(madeOver(s, frame(s), { from: "a", drop: [], outline: [7], smooth: 2 }));
    expect(ragged[2][5]).toBe(".");
    expect(smooth[2][5]).toBe("7");
    // him as he was
    for (let y = 0; y < 7; y++) for (let x = 0; x < 13; x++) if (s.data[(y * 13 + x) * 4 + 3]) expect(smooth[y][x]).toBe("5");
  });

  it("leaves every colour not dropped as it was", () => {
    const s = sheet(["2345", "6789"]);
    expect(rows(madeOver(s, frame(s), { from: "a", drop: [1] }))).toEqual(["2345", "6789"]);
  });
});

describe("addDrawings", () => {
  it("lays each below the sheet, its feet where the drawing's were, the sheet kept", () => {
    const s = sheet(["5511", "5511"]);
    const frames = { a: { x: 0, y: 0, w: 4, h: 2, anchor: [1, 2] as [number, number] } };
    const { sheet: out, added } = addDrawings(s, frames, { a_bare: { from: "a", drop: [1] }, missing: { from: "z", drop: [1] } });
    expect(added).toEqual({ a_bare: { x: 0, y: 4, w: 4, h: 2, anchor: [1, 2] } });
    expect(rows(out)).toEqual(["5511", "5511", "....", "....", "55..", "55.."]);
  });

  it("is the sheet itself with nothing to add", () => {
    const s = sheet(["5"]);
    expect(addDrawings(s, {}, {})).toEqual({ sheet: s, added: {} });
  });
});
