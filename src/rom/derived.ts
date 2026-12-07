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
  /**
   * Px the outline rounds over: notches in his shape narrower than this —
   * between his hair's spikes — filled with the outline's first colour and
   * the outline laid round the shape so closed, as Vegeta's drawings are
   * (owner, 2026-12-07: ours traced each spike, ragged). 0: every px.
   */
  smooth?: number;
}

/** Section file `drawings.json`: our drawings by id. */
export type DrawingsFile = Record<string, DerivedDrawing>;

/** Px between drawings on the added row. */
const GAP = 2;
const AROUND: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * `frame` of an indexed sheet made over by `recipe`. His body is every pixel
 * not of a dropped colour; a dropped one stays where nothing outside the
 * drawing reaches it but through him — aura drawn on him — and is gone
 * elsewhere, the outline laid round his body instead, transparent px too.
 */
export function madeOver(sheet: Rgba, frame: FrameDef, { drop, outline = [], smooth = 0 }: DerivedDrawing): Rgba {
  const { w, h } = frame;
  const gone = new Set(drop);
  const index = new Int16Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = ((frame.y + y) * sheet.width + frame.x + x) * 4;
      index[y * w + x] = sheet.data[at + 3] ? sheet.data[at] : -1;
    }
  }
  const body = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) body[i] = index[i] >= 0 && !gone.has(index[i]) ? 1 : 0;
  // his shape closed over notches narrower than `smooth`: grown by it, then shrunk back
  const shape = smooth > 0 ? grown(grown(body, w, h, smooth, 1), w, h, smooth, 0) : body;
  // what the outside reaches without crossing his shape, from the drawing's edge
  const outside = new Uint8Array(w * h);
  const queue: number[] = [];
  const reach = (x: number, y: number) => {
    const i = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || outside[i] || shape[i]) return;
    outside[i] = 1;
    queue.push(i);
  };
  for (let x = 0; x < w; x++) (reach(x, 0), reach(x, h - 1));
  for (let y = 0; y < h; y++) (reach(0, y), reach(w - 1, y));
  for (let q = 0; q < queue.length; q++) for (const [dx, dy] of AROUND) reach((queue[q] % w) + dx, Math.floor(queue[q] / w) + dy);
  const data = new Uint8Array(w * h * 4);
  const L = outline.length;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let colour: number;
      if (body[i] || (!outside[i] && !shape[i])) colour = index[i];
      // a notch his shape closes over: the outline's first colour
      else if (shape[i]) colour = L > 0 ? outline[0] : index[i];
      else {
        // how far from his shape, round: the outline's ring it falls in, its corners rounded
        let d = Infinity;
        for (let dy = -L - 1; dy <= L + 1; dy++) {
          for (let dx = -L - 1; dx <= L + 1; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && shape[yy * w + xx]) d = Math.min(d, Math.hypot(dx, dy));
          }
        }
        const ring = Math.round(d);
        colour = ring >= 1 && ring <= L ? outline[ring - 1] : -1;
      }
      if (colour >= 0) data.set([colour, 0, 0, 255], i * 4);
    }
  }
  return { width: w, height: h, data };
}

/** `mask` grown (`to` 1) or shrunk (`to` 0) by a round brush of `r` px. */
function grown(mask: Uint8Array, w: number, h: number, r: number, to: 0 | 1): Uint8Array {
  const out = mask.slice();
  const R = Math.ceil(r);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x] === to) continue;
      search: for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (Math.hypot(dx, dy) > r) continue;
          const xx = x + dx, yy = y + dy;
          const v = xx >= 0 && yy >= 0 && xx < w && yy < h ? mask[yy * w + xx] : 0;
          if (v === to) {
            out[y * w + x] = to;
            break search;
          }
        }
      }
    }
  }
  return out;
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
