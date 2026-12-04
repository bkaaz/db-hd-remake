/**
 * Sounds drawn as spectrograms, one row a sound, for a reader who sees but
 * cannot hear: time runs right, pitch up on a log scale, loudness is
 * brightness. The rows are in the order given, so the table printed beside
 * the sheet names them — row 1 at the top.
 */

import type { Rgba } from "../../../src/sprites/png";
import { HOP, WINDOW, type Spectra } from "./spectrum";

const ROW_H = 96;
const GAP = 4;
const LOW_HZ = 100;
const DB_RANGE = 70;

/** `width` pixels hold `seconds` of sound, so rows share one time scale. */
export function spectrogramSheet(rows: Spectra[], width: number, seconds: number): Rgba {
  const height = rows.length * (ROW_H + GAP);
  const data = new Uint8Array(width * height * 4);
  for (let p = 3; p < data.length; p += 4) data[p] = 255; // black where a row has ended
  rows.forEach((s, r) => drawRow(s, data, width, r * (ROW_H + GAP), seconds));
  // the gaps a dim blue line, the marks every 0.25 s a brighter one
  for (let r = 0; r < rows.length; r++) {
    const y0 = r * (ROW_H + GAP) + ROW_H;
    for (let y = y0; y < y0 + GAP; y++) for (let x = 0; x < width; x++) put(data, width, x, y, [30, 40, 70]);
    for (let t = 0.25; t < seconds; t += 0.25) {
      const x = Math.round((t / seconds) * width);
      for (let y = y0; y < y0 + GAP; y++) put(data, width, x, y, [120, 160, 255]);
    }
  }
  return { width, height, data };
}

function drawRow(s: Spectra, data: Uint8Array, width: number, top: number, seconds: number): void {
  const nyquist = s.rate / 2;
  const peak = Math.max(1e-9, ...s.frames.map((f) => Math.max(...f)));
  const framesPerPx = (seconds * s.rate) / HOP / width;
  for (let x = 0; x < width; x++) {
    const frame = s.frames[Math.floor(x * framesPerPx)];
    if (!frame) break;
    for (let y = 0; y < ROW_H; y++) {
      const hz = LOW_HZ * Math.pow(nyquist / LOW_HZ, 1 - y / (ROW_H - 1));
      const bin = Math.min(frame.length - 1, Math.round((hz * WINDOW) / s.rate));
      const db = 20 * Math.log10(frame[bin] / peak + 1e-12);
      const v = Math.max(0, 1 + db / DB_RANGE);
      put(data, width, x, top + y, heat(v));
    }
  }
}

/** Black → purple → orange → white. */
function heat(v: number): [number, number, number] {
  const c = (a: number) => Math.round(255 * Math.min(1, Math.max(0, a)));
  return [c(v * 1.6), c((v - 0.45) * 1.8), c(v < 0.5 ? v * 1.2 : (v - 0.8) * 5)];
}

function put(data: Uint8Array, width: number, x: number, y: number, rgb: [number, number, number]): void {
  const p = (y * width + x) * 4;
  data[p] = rgb[0];
  data[p + 1] = rgb[1];
  data[p + 2] = rgb[2];
  data[p + 3] = 255;
}
