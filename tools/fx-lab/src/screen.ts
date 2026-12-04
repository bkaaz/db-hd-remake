/**
 * The lab's screen: pictures of `src/fx/` laid over one another at the
 * game's resolution, the brighter index winning where two meet — the flare
 * over the wave's start lights it, never hides it.
 */

import { ENERGY_BLUE, type Picture } from "../../../src/fx/energy";

export const SCREEN_W = 256;
export const SCREEN_H = 160;
/** Where the hands are on the screen, and how tall the grey stand-in for a fighter is. */
export const HANDS: [number, number] = [36, 90];
const FIGURE_H = 64;

/** A picture and where its `at` pixel (in it) lands: on the hands. */
export interface Layer {
  picture: Picture;
  at: [number, number];
}

export function paint(canvas: HTMLCanvasElement, layers: Layer[], o: { zoom: number; bg: string; figure: boolean }): void {
  const ctx = canvas.getContext("2d")!;
  canvas.width = SCREEN_W;
  canvas.height = SCREEN_H;
  canvas.style.width = `${SCREEN_W * o.zoom}px`;
  ctx.fillStyle = o.bg;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (o.figure) {
    ctx.fillStyle = "#555a66";
    ctx.fillRect(HANDS[0] - 22, HANDS[1] - FIGURE_H / 2, 20, FIGURE_H);
  }
  const index = new Uint8Array(SCREEN_W * SCREEN_H);
  for (const { picture: p, at } of layers) {
    const left = HANDS[0] - at[0], top = Math.round(HANDS[1] - at[1]);
    for (let y = 0; y < p.height; y++) {
      for (let x = 0; x < p.width; x++) {
        const sx = left + x, sy = top + y;
        if (sx < 0 || sy < 0 || sx >= SCREEN_W || sy >= SCREEN_H) continue;
        index[sy * SCREEN_W + sx] = Math.max(index[sy * SCREEN_W + sx], p.pixels[y * p.width + x]);
      }
    }
  }
  const img = ctx.getImageData(0, 0, SCREEN_W, SCREEN_H);
  index.forEach((i, k) => i && img.data.set(ENERGY_BLUE[i], k * 4));
  ctx.putImageData(img, 0, 0);
}
