/**
 * What moves inside an energy body and along its edges, so it reads as
 * flowing even while it stands still. Each row of streaks starts at its own
 * place and runs at its own speed: rows sharing one grid line their ends up
 * into vertical seams, which the eye takes for columns marching sideways.
 */

import { roll } from "./energy";

export type StreakStyle = "off" | "dash" | "long" | "spark" | "slant";

export interface Streaks {
  style: StreakStyle;
  /** Share of each row covered, 0..1. */
  density: number;
  /** A streak's length, px (a spark's is a sixth of it). */
  length: number;
  /** px a frame, + towards the front; each row runs between 0.6 and 1.4 times it. */
  speed: number;
  /** How much darker a streak is, 0..1 of the brightness. */
  dim: number;
}

export interface Flicker {
  /** How far an edge moves in or out, px. */
  amount: number;
  /** Frames between one edge and the next; 1 every frame. */
  every: number;
}

export const STREAK_STYLES: StreakStyle[] = ["off", "dash", "long", "spark", "slant"];
/** How steep a slanted streak runs: px along for each row down. */
const SLANT = 2;

/** Whether pixel `x` of row `y` is inside a streak at `frame`. */
export function inStreak(s: Streaks, x: number, y: number, frame: number): boolean {
  if (s.style === "off" || s.density <= 0) return false;
  const rowSpeed = s.speed * (0.6 + 0.8 * roll(y, 11));
  const phase = roll(y, 12) * 997;
  const len = Math.max(1, s.style === "spark" ? s.length / 6 : s.length);
  const along = x - frame * rowSpeed + phase + (s.style === "slant" ? y * SLANT : 0);
  const cell = Math.floor(along / len);
  if (roll(y, cell, 13) >= s.density) return false;
  if (s.style !== "long") return true;
  // long ones each cut to their own length, so their ends scatter even within a row
  return along - cell * len < len * (0.35 + 0.65 * roll(y, cell, 14));
}

/** An edge's offset, px, at column `x`: smooth along the body, changing every `every` frames. */
export function edgeAt(f: Flicker, x: number, frame: number, salt: number): number {
  if (f.amount <= 0) return 0;
  const step = Math.floor(frame / Math.max(1, f.every));
  const span = 6;
  const i = Math.floor(x / span);
  const t = x / span - i;
  const a = roll(i, step, salt) - 0.5;
  const b = roll(i + 1, step, salt) - 0.5;
  return f.amount * 2 * (a + (b - a) * t * t * (3 - 2 * t));
}
