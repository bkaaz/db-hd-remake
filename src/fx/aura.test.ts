import { describe, expect, it } from "vitest";
import { auraCentres, auraOf, auraPhase, boundsOf, resized, withoutRim, shapeOf, type AuraStyle } from "./aura";
import { centresOf, middlesOf } from "./auraBig";
import { inTear } from "./auraCandle";
import { humps } from "./auraFuzz";
import { columnField, columnSpans } from "./auraColumn";
import { contourField, drawnUp, inStreak as inContourStreak } from "./auraContour";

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

describe("centresOf", () => {
  it("puts a middle in each heap of his px", () => {
    // two blobs, 10 px apart
    const W2 = 20, m = new Uint8Array(W2 * 6);
    for (let y = 1; y < 5; y++) for (const x of [1, 2, 3, 15, 16, 17]) m[y * W2 + x] = 1;
    const centres = centresOf(m, W2, 2).sort((a, b) => a[0] - b[0]);
    expect(centres).toEqual([[2.5, 3], [16.5, 3]]);
  });

  it("is his one middle with one asked for", () => {
    expect(centresOf(new Uint8Array([0, 1, 1, 0]), 4, 1)).toEqual([[2, 0.5]]);
  });
});

describe("auraCentres", () => {
  it("is a big aura's middles over his drawing, none for a small one", () => {
    const big: AuraStyle = { ...style, big: { spread: 3, round: 0, flames: { count: 4, tall: 3, wide: 0.1, rise: 0 }, rim: 1, centres: 3 } };
    const centres = auraCentres(drawn, W, H, big);
    expect(centres).toHaveLength(3);
    for (const { at: [x, y] } of centres) expect(drawn(Math.floor(x), Math.floor(y))).toBe(true);
    expect(auraCentres(drawn, W, H, style)).toEqual([]);
  });

  it("goes out from each middle, its flames moving with how many there are", () => {
    const with_ = (n: number): AuraStyle => ({ ...style, swap: false, big: { spread: 3, round: 0, flames: { count: 10, tall: 5, wide: 0.08, rise: 0 }, rim: 0, centres: n } });
    expect(at(auraOf(drawn, W, H, with_(3), 0))).not.toEqual(at(auraOf(drawn, W, H, with_(1), 0)));
  });
});

describe("flames up only from the low middles", () => {
  const big = (upFromLow: boolean): AuraStyle => ({ ...style, swap: false, big: { spread: 3, round: 0, flames: { count: 30, tall: 6, wide: 0.05, rise: 0 }, rim: 0, centres: 3, upFromLow, low: 0.4 } });

  it("marks only the middles in his lowest share as up only, and none without the switch", () => {
    const marks = auraCentres(drawn, W, H, big(true));
    expect(marks.some((c) => c.upOnly)).toBe(true);
    for (const c of marks) expect(c.upOnly).toBe(c.at[1] >= 28 - 20 * 0.4);
    expect(auraCentres(drawn, W, H, big(false)).every((c) => !c.upOnly)).toBe(true);
  });

  it("sends no flame down from them: nothing reaches as far below his feet", () => {
    const deepest = (s: AuraStyle) => Math.max(...auraOf(drawn, W, H, s, 0).map((p) => p.y));
    expect(deepest(big(true))).toBeLessThan(deepest(big(false)));
    expect(deepest(big(true))).toBeLessThanOrEqual(27 + 3);
  });
});

describe("flames drawn up, and the field near his feet", () => {
  const big = (upward: number, lowSpread?: number): AuraStyle => ({ ...style, swap: false, big: { spread: 4, round: 0, flames: { count: 30, tall: 6, wide: 0.05, rise: 0, upward }, rim: 0, centres: 3, upFromLow: lowSpread !== undefined, low: 0.4, lowSpread } });

  it("sends the flames up the more `upward` asks, none beside his feet at 1", () => {
    const beside = (s: AuraStyle) => auraOf(drawn, W, H, s, 0).filter((p) => p.y > 20 && (p.x < 5 - 4 || p.x >= 15 + 4)).length;
    expect(beside(big(1))).toBe(0);
    expect(beside(big(0))).toBeGreaterThan(0);
  });

  it("stands the field off him by `lowSpread` by his feet, where flames go up only", () => {
    const deepest = (s: AuraStyle) => Math.max(...auraOf(drawn, W, H, s, 0).map((p) => p.y));
    expect(deepest(big(0, 1))).toBeLessThanOrEqual(27 + 1);
  });
});

describe("middlesOf", () => {
  // a body 8 by 8 with a thin arm, 2 px thick, reaching 20 px out to its right
  const W3 = 32, m = new Uint8Array(W3 * 10);
  for (let y = 1; y < 9; y++) for (let x = 1; x < 9; x++) m[y * W3 + x] = 1;
  for (let y = 3; y < 5; y++) for (let x = 9; x < 29; x++) m[y * W3 + x] = 1;
  const big = (cover: number) => ({ spread: 3, round: 0, flames: { count: 4, tall: 3, wide: 0.1, rise: 0 }, rim: 0, centres: 1, cover });

  it("adds a middle in his thin arm, which the heaps missed, so no px of him is farther than `cover`", () => {
    const middles = middlesOf(m, W3, big(8));
    expect(middles.filter((c) => c.added).length).toBeGreaterThan(0);
    for (let i = 0; i < m.length; i++) {
      if (!m[i]) continue;
      const [x, y] = [(i % W3) + 0.5, Math.floor(i / W3) + 0.5];
      expect(Math.min(...middles.map(({ at }) => Math.hypot(x - at[0], y - at[1])))).toBeLessThanOrEqual(8);
    }
    // in the arm, not at its tip
    const added = middles.find((c) => c.added)!.at;
    expect(added[1]).toBeGreaterThan(3);
    expect(added[1]).toBeLessThan(5);
  });

  it("adds none without `cover`", () => {
    expect(middlesOf(m, W3, big(0)).every((c) => !c.added)).toBe(true);
  });
});

describe("middlesOf, far ends", () => {
  // a body 8 by 8 and a short fist 4 px out to its right
  const W4 = 20, m = new Uint8Array(W4 * 10);
  for (let y = 1; y < 9; y++) for (let x = 1; x < 9; x++) m[y * W4 + x] = 1;
  for (let y = 4; y < 6; y++) for (let x = 9; x < 13; x++) m[y * W4 + x] = 1;
  const big = (tips: number) => ({ spread: 3, round: 0, flames: { count: 4, tall: 3, wide: 0.1, rise: 0 }, rim: 0, centres: 1, tips });

  it("gives his far end a middle of its own, toward the fist", () => {
    const added = middlesOf(m, W4, big(6)).filter((c) => c.added);
    expect(added).toHaveLength(1);
    expect(added[0].at[0]).toBeGreaterThan(8);
  });

  it("gives none where no end is farther than `tips`, nor without it", () => {
    expect(middlesOf(m, W4, big(20)).filter((c) => c.added)).toEqual([]);
    expect(middlesOf(m, W4, big(0)).filter((c) => c.added)).toEqual([]);
  });
});

describe("inTear", () => {
  it("is round below its middle and drawn to a point above", () => {
    expect(inTear(4, -4 + 1, 5, 20, 1, 0)).toBe(true);
    expect(inTear(5, -4, 5, 20, 1, 0)).toBe(false);
    expect(inTear(4, 2, 5, 20, 1, 0)).toBe(true);
    expect(inTear(4, 15, 5, 20, 1, 0)).toBe(false);
    expect(inTear(0, 19, 5, 20, 1, 0)).toBe(true);
    expect(inTear(0, 21, 5, 20, 1, 0)).toBe(false);
  });

  it("sways its tip aside, not its foot", () => {
    expect(inTear(3, 18, 5, 20, 1, 3)).toBe(true);
    expect(inTear(-3, 18, 5, 20, 1, 3)).toBe(false);
    expect(inTear(4, -2, 5, 20, 1, 3)).toBe(true);
  });
});

describe("auraOf, candle", () => {
  const candle: AuraStyle = { ...style, swap: false, big: { spread: 2, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, centres: 3, candle: { width: 6, tall: 20, curve: 1.5, sway: 2 } } };
  const aura = auraOf(drawn, W, H, candle, 0);

  it("is one flame pointing up: far above his head, close by his sides and feet", () => {
    const top = Math.min(...aura.map((p) => p.y)), bottom = Math.max(...aura.map((p) => p.y));
    expect(8 - top).toBeGreaterThan(10);
    expect(bottom - 27).toBeLessThanOrEqual(2 + 6);
    // narrower towards its tip than at his body
    const across = (y: number) => aura.filter((p) => p.y === y).length;
    expect(across(top + 2)).toBeLessThan(across(14));
  });

  it("is a tall flame or a short one from one phase to the next", () => {
    expect(at(auraOf(drawn, W, H, candle, 1))).not.toEqual(at(aura));
  });
});

describe("auraOf, fuzz", () => {
  const fuzz = (out: number, specks: number): AuraStyle => ({ ...style, swap: false, big: { spread: 2, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, centres: 1, fuzz: { out, grain: 3, rough: 0.4, specks, reach: 4 } } });

  it("frays its edge out to `out` past the spread, never farther, and somewhere else each phase", () => {
    const plain = auraOf(drawn, W, H, fuzz(0, 0), 0).length;
    const frayed = auraOf(drawn, W, H, fuzz(5, 0), 0);
    expect(frayed.length).toBeGreaterThan(plain);
    // the body runs 8..27 down: nothing past 2 + 5 below him
    expect(Math.max(...frayed.map((p) => p.y))).toBeLessThanOrEqual(27 + 7);
    expect(at(auraOf(drawn, W, H, fuzz(5, 0), 1))).not.toEqual(at(frayed));
  });

  it("floats specks off it in the rim's colour, none without `specks`", () => {
    const without = auraOf(drawn, W, H, fuzz(3, 0), 0);
    const withSpecks = auraOf(drawn, W, H, fuzz(3, 0.5), 0);
    expect(withSpecks.length).toBeGreaterThan(without.length);
  });
});

describe("humps", () => {
  it("is smooth: neighbours a px apart differ little, a lattice apart may differ much", () => {
    for (let x = 0; x < 20; x++) expect(Math.abs(humps(x + 0.1, 3, 8, 1) - humps(x, 3, 8, 1))).toBeLessThan(0.1);
  });
});

describe("columnSpans", () => {
  // a head 2 wide on rows 2..3, fists 10 wide on row 6, feet 4 wide on row 9
  const W5 = 20, H5 = 12, m = new Uint8Array(W5 * H5);
  for (const [y, l, r] of [[2, 9, 10], [3, 9, 10], [6, 5, 14], [9, 8, 11]]) for (let x = l; x <= r; x++) m[y * W5 + x] = 1;
  const col = { rise: 1, fall: 3, teeth: 0, period: 4, crown: 0, spikes: 1, streaks: 0, streakLen: 4 };
  const spans = columnSpans(m, W5, H5, col, 0);

  it("narrows by `rise` a px up from his widest, to a tip above his head", () => {
    expect(spans[6]).toEqual([5, 14]);
    expect(spans[4]).toEqual([7, 12]);
    expect(spans[2]).toEqual([9, 10]);
    expect(spans[1][0]).toBeGreaterThan(spans[1][1]);
  });

  it("is not widened by his legs: it closes in above them", () => {
    const legs = columnSpans(m, W5, H5, { ...col, legs: 0.4 }, 0);
    expect(legs[9][0]).toBeGreaterThan(legs[9][1]);
    expect(legs[6]).toEqual([5, 14]);
  });

  it("closes in to his feet by `fall` a px down", () => {
    expect(spans[7]).toEqual([8, 11]);
    expect(spans[9]).toEqual([8, 11]);
    expect(spans[11][0]).toBeGreaterThan(spans[11][1]);
  });
});

describe("auraOf, column", () => {
  const column = (crown: number, streaks: number): AuraStyle => ({ ...style, colours: ["#ffffff", "#ffff00", "#00ff00"], swap: false, big: { spread: 2, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, centres: 1, column: { rise: 1.5, fall: 2, teeth: 2, period: 4, crown, spikes: 3, streaks, streakLen: 4 } } });

  it("rises over his head, the more with a crown", () => {
    const top = (s: AuraStyle) => Math.min(...auraOf(drawn, W, H, s, 0).map((p) => p.y));
    expect(top(column(0, 0))).toBeLessThan(8);
    expect(top(column(8, 0))).toBeLessThan(top(column(0, 0)));
  });

  it("runs streaks up inside it, none without them", () => {
    expect(auraOf(drawn, W, H, column(4, 0), 0).some((p) => p.colour === "#00ff00")).toBe(false);
    expect(auraOf(drawn, W, H, column(4, 1), 0).some((p) => p.colour === "#00ff00")).toBe(true);
  });
});

describe("columnField, a column for each middle", () => {
  // his body 8 wide and a fist far off to his right
  const W6 = 40, H6 = 40, m = new Uint8Array(W6 * H6);
  for (let y = 10; y <= 30; y++) for (let x = 5; x <= 12; x++) m[y * W6 + x] = 1;
  for (let y = 20; y <= 22; y++) for (let x = 28; x <= 31; x++) m[y * W6 + x] = 1;
  const col = { rise: 0.5, fall: 3, teeth: 0, period: 4, crown: 0, spikes: 1, streaks: 0, streakLen: 4 };

  it("with one middle, one column bridging his body and his fist", () => {
    expect(columnField(m, W6, H6, col, 0, [[8.5, 20]], 0, 1)[15 * W6 + 20]).toBe(1);
  });

  it("with a middle in his fist, its own column rising from it, and none between", () => {
    const field = columnField(m, W6, H6, col, 0, [[8.5, 20], [29.5, 21]], 0, 1);
    expect(field[15 * W6 + 20]).toBe(0);
    expect(field[19 * W6 + 29]).toBe(1);
  });
});

describe("columnField, the candle's flames", () => {
  // a body 8 wide, rows 10..30
  const W7 = 40, H7 = 60, m = new Uint8Array(W7 * H7);
  for (let y = 20; y <= 50; y++) for (let x = 16; x <= 23; x++) m[y * W7 + x] = 1;
  const col = { rise: 0.5, fall: 3, teeth: 0, period: 4, crown: 0, spikes: 1, streaks: 0, streakLen: 4 };
  const count = (f: Uint8Array) => f.reduce((s, v) => s + v, 0);

  it("rise from its sides and top, pointing up, taller than the column alone", () => {
    const plain = columnField(m, W7, H7, col, 0, [[19.5, 35]], 0, 1);
    const flames = columnField(m, W7, H7, { ...col, tears: { width: 3, tall: 12, curve: 1.5, sway: 0, every: 5 } }, 0, [[19.5, 35]], 0, 1);
    expect(count(flames)).toBeGreaterThan(count(plain));
    const top = (f: Uint8Array) => Math.floor(f.findIndex((v) => v === 1) / W7);
    expect(top(flames)).toBeLessThan(top(plain));
  });
});

describe("columnField, no holes", () => {
  it("fills a hole its outside cannot reach", () => {
    // a ring of a body: its middle is a hole the column covers anyway, but the outline alone leaves it
    const W8 = 20, H8 = 20, m = new Uint8Array(W8 * H8);
    for (let y = 5; y <= 14; y++) for (let x = 5; x <= 14; x++) if (x === 5 || x === 14 || y === 5 || y === 14) m[y * W8 + x] = 1;
    const col = { rise: 9, fall: 9, teeth: 0, period: 4, crown: 0, spikes: 1, streaks: 0, streakLen: 4, legs: 1, hug: 1 };
    expect(columnField(m, W8, H8, col, 0, [[10, 10]], 0, 1)[10 * W8 + 10]).toBe(1);
  });
});

describe("drawnUp", () => {
  it("draws each px up `by` px, never down", () => {
    const m = new Uint8Array(1 * 10);
    m[6] = 1;
    expect([...drawnUp(m, 1, 10, 3)]).toEqual([0, 0, 0, 1, 1, 1, 1, 0, 0, 0]);
  });
});

describe("contourField", () => {
  // a body 6 wide on rows 30..39, two legs 2 wide on rows 40..49, 4 px apart, his left foot pointing in
  const W9 = 40, H9 = 70, m = new Uint8Array(W9 * H9);
  for (let y = 30; y <= 39; y++) for (let x = 17; x <= 22; x++) m[y * W9 + x] = 1;
  for (let y = 40; y <= 49; y++) for (const x of [15, 16, 23, 24]) m[y * W9 + x] = 1;
  for (const x of [17, 18]) m[49 * W9 + x] = 1;
  const contour = (size: number, legs = 0.4, width = 0.5) => ({ size, lift: 2, legs, round: 0, flames: { tall: 0, width, every: 1, curve: 1.5, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 } });
  const field = (size: number, legs?: number, width?: number) => contourField(m, W9, H9, contour(size, legs, width), [[20, 38]], 0, 1, 1);

  it("stands `size` off him at his side, drawn up over his head, never down past his feet", () => {
    const f = field(2);
    expect(f[32 * W9 + 15]).toBe(1);
    expect(f[32 * W9 + 14]).toBe(0);
    expect(f[(30 - 4 - 2) * W9 + 20]).toBe(1);
    expect(f[(49 + 3) * W9 + 15]).toBe(0);
  });

  it("leaves the gap between his legs: his foot pointing into it is not drawn up", () => {
    expect(field(1)[46 * W9 + 18]).toBe(0);
    expect(field(1, 0)[46 * W9 + 18]).toBe(1);
  });

  it("is one size: twice the size, every length twice", () => {
    const top = (f: Uint8Array) => Math.floor(f.findIndex((v) => v === 1) / W9);
    expect(30 - top(field(4, 0.4, 0))).toBe(2 * (30 - top(field(2, 0.4, 0))));
  });
});

describe("contour, its flames and streaks run up", () => {
  const W10 = 30, H10 = 50, m = new Uint8Array(W10 * H10);
  for (let y = 20; y <= 40; y++) for (let x = 12; x <= 17; x++) m[y * W10 + x] = 1;
  const c = { size: 2, lift: 1, round: 0, flames: { tall: 3, width: 0.6, every: 1.5, curve: 1.5, sway: 0, fan: 0, top: 0 }, streaks: { share: 1, len: 2 } };

  it("its flames are somewhere else from one phase to the next", () => {
    const at = (p: number) => [...contourField(m, W10, H10, c, [[15, 30]], p, 6, 1)].join("");
    expect(at(1)).not.toEqual(at(0));
  });

  it("a streak's dashes move up a step each phase, and come round after all of them", () => {
    const column = (p: number) => Array.from({ length: 16 }, (_, y) => inContourStreak(c, 5, y, p, 4, 1));
    // period 2 × len × size = 8 px, 2 px a phase: phase 1 is phase 0 two px higher
    expect(column(1).slice(0, 14)).toEqual(column(0).slice(2, 16));
    expect(column(4)).toEqual(column(0));
  });
});

describe("contour, the same on every drawing", () => {
  it("draws him moved in his picture with the same aura, moved: its flames and streaks counted from him, not the corner", () => {
    const style: AuraStyle = { colours: ["#ffffff", "#ffff00", "#00ff00"], smooth: 0, licks: { density: 0, low: 0, high: 0, up: 0 }, phases: 6, every: 1, swap: false, seed: 3,
      big: { spread: 0, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, centres: 1, contour: { size: 2, lift: 2, round: 0, flames: { tall: 3, width: 0.6, every: 2, curve: 1.5, sway: 0.3, fan: 0.4, top: 0.3 }, streaks: { share: 0.5, len: 1.5 } } } };
    const body = (x: number, y: number) => x >= 8 && x <= 15 && y >= 10 && y <= 37;
    const [dx, dy] = [5, 3];
    const moved = (x: number, y: number) => body(x - dx, y - dy);
    for (const phase of [0, 2]) {
      const a = auraOf(body, 40, 50, style, phase).map((p) => `${p.x},${p.y},${p.colour}`).sort();
      const b = auraOf(moved, 40, 50, style, phase).map((p) => `${p.x - dx},${p.y - dy},${p.colour}`).sort();
      expect(b).toEqual(a);
    }
  });
});

describe("contour, its flames sunk in from its edge", () => {
  const W11 = 30, H11 = 60, m = new Uint8Array(W11 * H11);
  for (let y = 25; y <= 45; y++) for (let x = 12; x <= 17; x++) m[y * W11 + x] = 1;
  const field = (sink: number) => contourField(m, W11, H11, { size: 2, lift: 1, round: 0, flames: { tall: 4, width: 0.6, every: 1.5, curve: 1.5, sway: 0, fan: 0, top: 0, sink }, streaks: { share: 0, len: 1 } }, [[15, 35]], 1, 6, 1);
  const top = (f: Uint8Array) => Math.floor(f.findIndex((v) => v === 1) / W11);

  it("start lower over his head, the deeper they are sunk", () => {
    expect(top(field(2))).toBeGreaterThan(top(field(0)));
  });
});

describe("contour, its flames move smoothly", () => {
  it("changes a px or two from one phase to the next, many phases in a round: its sway follows its life, not a roll each phase", () => {
    const W12 = 40, H12 = 60, m = new Uint8Array(W12 * H12);
    for (let y = 25; y <= 45; y++) for (let x = 17; x <= 22; x++) m[y * W12 + x] = 1;
    const c = { size: 2, lift: 1, round: 0, flames: { tall: 6, width: 0.5, every: 4, curve: 1.5, sway: 2, fan: 0, top: 0 }, streaks: { share: 0, len: 1 } };
    const at = (p: number) => contourField(m, W12, H12, c, [[20, 35]], p, 400, 1);
    const [a, b] = [at(100), at(101)];
    expect(a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0)).toBeLessThan(12);
  });
});

describe("resized", () => {
  const contour: AuraStyle = { ...style, big: { spread: 2, round: 0, flames: { count: 0, tall: 0, wide: 0.1, rise: 0 }, rim: 1, contour: { size: 3, lift: 1, round: 0, flames: { tall: 1, width: 0.5, every: 1, curve: 1, sway: 0, fan: 0, top: 0 }, streaks: { share: 0, len: 1 } } } };

  it("brings a contour 1 px closer, and leaves the style it came from as it was", () => {
    expect(resized(contour, -1).big!.contour!.size).toBe(2);
    expect(contour.big!.contour!.size).toBe(3);
  });

  it("moves a big aura's spread, never below 0, and leaves a small one", () => {
    const big: AuraStyle = { ...style, big: { ...contour.big!, contour: undefined } };
    expect(resized(big, -5).big!.spread).toBe(0);
    expect(resized(style, 3)).toBe(style);
  });
});

describe("big aura, no holes", () => {
  it("leaves no clear px shut in by its field, where flames met", () => {
    const big: AuraStyle = { ...style, big: { spread: 4, round: 2, flames: { count: 60, tall: 8, wide: 0.07, rise: 0.4, upward: 0.35 }, rim: 1, centres: 2 } };
    for (const phase of [0, 1, 2]) {
      const px = auraOf(drawn, W, H, big, phase);
      const pad = 40, PW = W + 2 * pad, PH = H + 2 * pad;
      const taken = new Uint8Array(PW * PH);
      for (const p of px) taken[(p.y + pad) * PW + p.x + pad] = 1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (drawn(x, y)) taken[(y + pad) * PW + x + pad] = 1;
      // the clear px the frame's edge reaches: all of them
      const seen = new Uint8Array(PW * PH);
      const stack = [0];
      seen[0] = 1;
      while (stack.length) {
        const i = stack.pop()!;
        for (const j of [i - 1, i + 1, i - PW, i + PW]) {
          if (j < 0 || j >= PW * PH || seen[j] || taken[j] || Math.abs((j % PW) - (i % PW)) > 1) continue;
          seen[j] = 1;
          stack.push(j);
        }
      }
      expect(taken.every((v, i) => v || seen[i])).toBe(true);
    }
  });
});

describe("boundsOf", () => {
  it("walks any number of px for their box, a ball's too many to spread", () => {
    const px = Array.from({ length: 300000 }, (_, i) => ({ x: i % 600, y: Math.floor(i / 600) }));
    expect(boundsOf(px)).toEqual([0, 0, 600, 500]);
    expect(boundsOf([{ x: 5, y: 5 }], [0, 0, 64, 64])).toEqual([0, 0, 64, 64]);
  });
});

describe("withoutRim", () => {
  it("leaves out the px of its second colour, keeping its field and what lies on him", () => {
    const s = { ...style, colours: ["#ffffff", "#ffff00"] };
    const px = [{ x: 0, y: 0, colour: "#ffffff" }, { x: 1, y: 0, colour: "#ffff00" }, { x: 2, y: 0, colour: "#ffff00", over: true }];
    expect(withoutRim(px, s).map((p) => p.x)).toEqual([0, 2]);
    expect(withoutRim(px, { ...s, colours: ["#ffffff"] })).toBe(px);
  });
});
