import { describe, expect, it } from "vitest";
import type { Rgba } from "../sprites/png";
import { addDrawings, withoutColours } from "./derived";

/** An indexed sheet from rows of digits: a digit is a colour index, `.` nothing. */
function sheet(rows: string[]): Rgba {
  const width = rows[0].length, height = rows.length;
  const data = new Uint8Array(width * height * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== "." && data.set([Number(c), 0, 0, 255], (y * width + x) * 4)));
  return { width, height, data };
}
const rows = (img: Rgba) => Array.from({ length: img.height }, (_, y) => Array.from({ length: img.width }, (_, x) => (img.data[(y * img.width + x) * 4 + 3] ? String(img.data[(y * img.width + x) * 4]) : ".")).join(""));
const whole = (s: Rgba) => ({ x: 0, y: 0, w: s.width, h: s.width, anchor: [0, 0] as [number, number] });

describe("withoutColours", () => {
  it("takes the dropped colours away round him, and keeps one he surrounds", () => {
    // 1 is the aura's colour: all round him, and once inside him
    const s = sheet(["1111111", "1155511", "1151511", "1155511", "1111111", "......."]);
    expect(rows(withoutColours(s, { ...whole(s), h: 6 }, [1]))).toEqual([".......", "..555..", "..515..", "..555..", ".......", "......."]);
  });

  it("leaves every other colour as it was", () => {
    const s = sheet(["2345", "6789"]);
    expect(rows(withoutColours(s, { x: 0, y: 0, w: 4, h: 2, anchor: [0, 0] }, [1]))).toEqual(["2345", "6789"]);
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
