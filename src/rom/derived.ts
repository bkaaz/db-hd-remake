/**
 * Drawings of our own made from the cartridge's (ADR 0098): a fighter's
 * `drawings.json` says how — drawing 18 with its aura taken off and an
 * outline round him — and the browser makes them from the ROM as it draws his sheet, so no
 * picture of the original ever enters the repo. Each is laid on a row below
 * the sheet and named in its frames like any other. Pure, on the sheet in
 * colour indices (`INDEXED`).
 */

import type { FrameDef } from "../entity/entityFile";
import type { Rgba } from "../sprites/png";

/**
 * A drawing of our own: drawing `from` with the colours `drop` taken out
 * round him — what is on him stays — and an even outline round his body in
 * its place, `outline`'s colours from him outwards, one px each (owner,
 * 2026-12-06: as drawing 156's; a clean edge, not the aura's ragged ends).
 */
export interface DerivedDrawing {
  from: string;
  drop: number[];
  outline?: number[];
}

/** Section file `drawings.json`: our drawings by id. */
export type DrawingsFile = Record<string, DerivedDrawing>;

/** Px between drawings on the added row. */
const GAP = 2;
const AROUND: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NEAR: [number, number][] = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * `frame` of an indexed sheet made over by `recipe`. His body is every pixel
 * not of a dropped colour; a dropped one stays where nothing outside the
 * drawing reaches it but through him — aura drawn on him — and is gone
 * elsewhere, the outline laid round his body instead, transparent px too.
 */
export function madeOver(sheet: Rgba, frame: FrameDef, { drop, outline = [] }: DerivedDrawing): Rgba {
  const { w, h } = frame;
  const gone = new Set(drop);
  const index = new Int16Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = ((frame.y + y) * sheet.width + frame.x + x) * 4;
      index[y * w + x] = sheet.data[at + 3] ? sheet.data[at] : -1;
    }
  }
  const body = (i: number) => index[i] >= 0 && !gone.has(index[i]);
  // what the outside reaches without crossing him, from the drawing's edge
  const outside = new Uint8Array(w * h);
  const queue: number[] = [];
  const reach = (x: number, y: number) => {
    const i = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || outside[i] || body(i)) return;
    outside[i] = 1;
    queue.push(i);
  };
  for (let x = 0; x < w; x++) (reach(x, 0), reach(x, h - 1));
  for (let y = 0; y < h; y++) (reach(0, y), reach(w - 1, y));
  for (let q = 0; q < queue.length; q++) for (const [dx, dy] of AROUND) reach((queue[q] % w) + dx, Math.floor(queue[q] / w) + dy);
  // how far each px outside is from him, as far as the outline goes
  const far = new Int16Array(w * h).fill(-1);
  let ring: number[] = [];
  for (let i = 0; i < w * h; i++) if (body(i)) (far[i] = 0, ring.push(i));
  for (let d = 1; d <= outline.length; d++) {
    const next: number[] = [];
    for (const i of ring) {
      for (const [dx, dy] of NEAR) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy;
        const j = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || far[j] >= 0 || !outside[j]) continue;
        far[j] = d;
        next.push(j);
      }
    }
    ring = next;
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const colour = outside[i] ? (far[i] > 0 ? outline[far[i] - 1] : -1) : index[i];
    if (colour >= 0) data.set([colour, 0, 0, 255], i * 4);
  }
  return { width: w, height: h, data };
}

/** The sheet with our drawings laid on a row below it, and where each is. */
export function addDrawings(sheet: Rgba, frames: Record<string, FrameDef>, drawings: DrawingsFile): { sheet: Rgba; added: Record<string, FrameDef> } {
  const made = Object.entries(drawings).flatMap(([id, d]) => {
    const from = frames[d.from];
    return from ? [{ id, from, image: madeOver(sheet, from, d) }] : [];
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
