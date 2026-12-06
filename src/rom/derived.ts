/**
 * Drawings of our own made from the cartridge's (ADR 0098): a fighter's
 * `drawings.json` says how — drawing 18 with the colours of its aura taken
 * out — and the browser makes them from the ROM as it draws his sheet, so no
 * picture of the original ever enters the repo. Each is laid on a row below
 * the sheet and named in its frames like any other. Pure, on the sheet in
 * colour indices (`INDEXED`).
 */

import type { FrameDef } from "../entity/entityFile";
import type { Rgba } from "../sprites/png";

/** A drawing of our own: drawing `from` without the colours `drop` — those the rest of him does not enclose, so his own white and yellow stay. */
export interface DerivedDrawing {
  from: string;
  drop: number[];
}

/** Section file `drawings.json`: our drawings by id. */
export type DrawingsFile = Record<string, DerivedDrawing>;

/** How far a dropped colour looks for the rest of him, px, and from how many of the four sides it must see him to stay. */
const LOOK = 2;
const SIDES = 3;
/** Px between drawings on the added row. */
const GAP = 2;

/** `frame` of an indexed sheet, its colours in `drop` gone where nothing else of him surrounds them. */
export function withoutColours(sheet: Rgba, frame: FrameDef, drop: readonly number[]): Rgba {
  const { w, h } = frame;
  const gone = new Set(drop);
  const index = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    const at = ((frame.y + y) * sheet.width + frame.x + x) * 4;
    return sheet.data[at + 3] ? sheet.data[at] : -1;
  };
  const kept = (i: number) => i >= 0 && !gone.has(i);
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = index(x, y);
      if (i < 0) continue;
      if (gone.has(i)) {
        let sides = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let r = 1; r <= LOOK; r++) {
            if (kept(index(x + dx * r, y + dy * r))) {
              sides++;
              break;
            }
          }
        }
        if (sides < SIDES) continue;
      }
      data.set([i, 0, 0, 255], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

/** The sheet with our drawings laid on a row below it, and where each is. */
export function addDrawings(sheet: Rgba, frames: Record<string, FrameDef>, drawings: DrawingsFile): { sheet: Rgba; added: Record<string, FrameDef> } {
  const made = Object.entries(drawings).flatMap(([id, d]) => {
    const from = frames[d.from];
    return from ? [{ id, from, image: withoutColours(sheet, from, d.drop) }] : [];
  });
  if (made.length === 0) return { sheet, added: {} };
  const width = Math.max(sheet.width, made.reduce((x, m) => x + m.image.width, 0) + GAP * (made.length - 1));
  const row = Math.max(...made.map((m) => m.image.height));
  const out: Rgba = { width, height: sheet.height + GAP + row, data: new Uint8Array(width * (sheet.height + GAP + row) * 4) };
  for (let y = 0; y < sheet.height; y++) out.data.set(sheet.data.subarray(y * sheet.width * 4, (y + 1) * sheet.width * 4), y * width * 4);
  const added: Record<string, FrameDef> = {};
  let x = 0;
  const top = sheet.height + GAP;
  for (const { id, from, image } of made) {
    for (let y = 0; y < image.height; y++) out.data.set(image.data.subarray(y * image.width * 4, (y + 1) * image.width * 4), ((top + y) * width + x) * 4);
    added[id] = { x, y: top, w: image.width, h: image.height, anchor: [from.anchor[0], from.anchor[1]] };
    x += image.width + GAP;
  }
  return { sheet: out, added };
}
