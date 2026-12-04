import { describe, expect, it } from "vitest";
import { edgeAt, inStreak, type Streaks } from "./streaks";

const dash: Streaks = { style: "dash", density: 0.3, length: 9, speed: 3, dim: 0.3 };
/** For each column, how many of 40 rows start a streak there. */
const startsByColumn = (s: Streaks, frame: number) =>
  Array.from({ length: 200 }, (_, x) => {
    let n = 0;
    for (let y = 0; y < 40; y++) if (inStreak(s, x, y, frame) && !inStreak(s, x - 1, y, frame)) n++;
    return n;
  });

describe("inStreak", () => {
  it("draws none when off", () => {
    for (let x = 0; x < 100; x++) expect(inStreak({ ...dash, style: "off" }, x, 3, 0)).toBe(false);
  });

  it("covers about `density` of a row", () => {
    let n = 0;
    for (let y = 0; y < 50; y++) for (let x = 0; x < 400; x++) if (inStreak(dash, x, y, 0)) n++;
    expect(n / 20000).toBeCloseTo(0.3, 1);
  });

  it("starts its rows' streaks in scattered columns, never lined up into a seam", () => {
    // 40 rows at a density of 0.3 start ~1.3 streaks per 9 px; a seam would put a dozen in one column
    expect(Math.max(...startsByColumn(dash, 5))).toBeLessThan(6);
  });

  it("moves its streaks forward with the frames", () => {
    const row = (f: number) => Array.from({ length: 300 }, (_, x) => inStreak(dash, x, 7, f));
    const now = row(10), later = row(20);
    // how well the row 10 frames on matches this one moved by `k` px
    const agree = (k: number) => {
      let same = 0;
      for (let x = 50; x < 250; x++) if (now[x] === later[x + k]) same++;
      return same / 200;
    };
    const best = (ks: number[]) => Math.max(...ks.map(agree));
    const forward = Array.from({ length: 45 }, (_, k) => k + 1);
    expect(best(forward)).toBeGreaterThan(0.95);
    expect(best(forward.map((k) => -k))).toBeLessThan(best(forward));
  });
});

describe("edgeAt", () => {
  const f = { amount: 2, every: 4 };

  it("holds still for `every` frames, then moves", () => {
    expect(edgeAt(f, 30, 8, 1)).toBe(edgeAt(f, 30, 11, 1));
    expect(edgeAt(f, 30, 12, 1)).not.toBe(edgeAt(f, 30, 11, 1));
  });

  it("changes smoothly along the body, within `amount`", () => {
    for (let x = 0; x < 100; x++) {
      expect(Math.abs(edgeAt(f, x, 0, 1))).toBeLessThanOrEqual(2);
      expect(Math.abs(edgeAt(f, x + 1, 0, 1) - edgeAt(f, x, 0, 1))).toBeLessThan(1);
    }
  });
});
