/**
 * What every energy shape is drawn with: a few shades of blue to white, laid
 * as pixels the way the SNES lays a gradient — steps between neighbouring
 * shades ordered-dithered (`dither.ts`), never blended. The shapes
 * (`wave.ts`, `shot.ts`) say how bright each pixel is; this turns that into
 * an index of the palette.
 */

import { ditherKeeps, DITHER_LEVELS } from "./dither";

/** A shape drawn into palette indices: 0 is nothing, the last is white. */
export interface Picture {
  width: number;
  height: number;
  /** `width × height` indices into `ENERGY_BLUE`, row by row. */
  pixels: Uint8Array;
}

/** A picture and the hands' pixel in it: what it grows out of, the wave running to +x. */
export interface Shape {
  picture: Picture;
  hands: [number, number];
}

/** Deep blue at the rim to white at the core, as RGB. */
export const ENERGY_BLUE: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [16, 40, 120],
  [32, 88, 216],
  [72, 160, 248],
  [160, 224, 255],
  [255, 255, 255],
];

const TOP = ENERGY_BLUE.length - 1;

/** The palette index for a brightness in 0..1 at pixel `x`, `y`. */
export function shade(brightness: number, x: number, y: number): number {
  if (brightness <= 0) return 0;
  const v = Math.min(1, brightness) * TOP;
  const step = Math.floor(v);
  const up = ditherKeeps(Math.round((v - step) * DITHER_LEVELS), x, y);
  return Math.min(TOP, step + (up ? 1 : 0));
}

/** A repeatable roll in [0, 1) from whole numbers, so a frame draws the same every time. */
export function roll(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

/** Brightness across a body `half` px from its middle: white at the centre, `rim` at the edge. */
export function across(dy: number, half: number, rim = 0.18): number {
  if (half <= 0 || Math.abs(dy) > half) return 0;
  const d = Math.abs(dy) / half;
  return 1 - (1 - rim) * d * d;
}

/** The faint light just outside a body's edge: `width` px of dithered dark blue, fading out. */
export function halo(dist: number, edge: number, width = 4): number {
  const out = dist - edge;
  return out > 0 && out <= width ? 0.22 * (1 - out / width) : 0;
}

/** A blank picture, then `paint` asked for each pixel's brightness. */
export function draw(width: number, height: number, paint: (x: number, y: number) => number): Picture {
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels[y * width + x] = shade(paint(x, y), x, y);
  return { width, height, pixels };
}

/** A picture from brightness already laid out row by row — for shapes drawn stroke by stroke. */
export function fromBrightness(width: number, height: number, bright: Float32Array): Picture {
  return draw(width, height, (x, y) => bright[y * width + x]);
}
