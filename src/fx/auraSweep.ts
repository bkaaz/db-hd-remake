/**
 * A white band sweeping up through him while his aura is up, from his feet
 * to the top of his head and again (owner, 2026-12-07): it lights his own px,
 * not what is round him. Its top and bottom thin out in a lattice of px, as
 * Gohan's charge lights him — the cartridge's dither, not a blur. Which px
 * it lights, frame by frame; and a flash of all of him. Pure.
 */

/** A sweep: `every` frames from his feet to past his head, `tall` px of rows whole and `soft` thinning out above and below them, as white as `alpha` (0–1). */
export interface Sweep {
  every: number;
  tall: number;
  soft: number;
  alpha: number;
}

/** The rows `[top, bottom)` of a drawing `h` tall the band covers `frame` frames on, the sweep going round; it comes in under his feet and goes out over his head. */
export function sweepRows(sweep: Sweep, frame: number, h: number): [number, number] {
  const every = Math.max(1, sweep.every);
  const t = (((frame % every) + every) % every) / every;
  // its top runs from his feet to `tall` past his head, so it rises in and out whole
  const top = Math.round(h - t * (h + sweep.tall));
  return [Math.max(0, top), Math.min(h, top + sweep.tall)];
}

/** An ordered dither each row of its own: a px's threshold in (0, 1), every 4 px of a row taking each of four, the next row moved 2 so they make no columns. A 4 by 4 Bayer spreads a share over 4 rows, and each soft row is one. */
const ORDER = [0, 2, 1, 3];
const threshold = (x: number, y: number) => (ORDER[(x + 2 * (y & 1)) & 3] + 0.5) / 4;

/** Whether the sweep lights px `x`, `y` of a drawing `h` tall `frame` frames on: every px of its whole rows, fewer and fewer of those its `soft` rows away. */
export function sweepLights(sweep: Sweep, frame: number, h: number, x: number, y: number): boolean {
  const every = Math.max(1, sweep.every);
  const t = (((frame % every) + every) % every) / every;
  const soft = Math.max(0, sweep.soft);
  // it comes in and goes out with its soft rows too
  const top = Math.round(h + soft - t * (h + sweep.tall + 2 * soft));
  const off = y < top ? top - y : y >= top + sweep.tall ? y - (top + sweep.tall) + 1 : 0;
  if (off === 0) return true;
  return off <= soft && threshold(x, y) < 1 - off / (soft + 1);
}

/** The rows `[top, bottom)` the sweep may light at all, its soft ones with it. */
export function sweepReach(sweep: Sweep, frame: number, h: number): [number, number] {
  const soft = Math.max(0, sweep.soft);
  const [top, bottom] = sweepRows({ ...sweep, tall: sweep.tall + 2 * soft }, frame, h);
  return [top, bottom];
}

/** A style's sweep with what it leaves out filled in — a slider moved in the lab makes it with only that one — or none. */
export function sweepOf(sweep: Partial<Sweep> | undefined): Sweep | undefined {
  return sweep && { every: 40, tall: 6, soft: 3, alpha: 0.7, ...sweep };
}

/** A flash: all of him white as `alpha`, for `frames` of every `every` frames (owner, 2026-12-07: he flickers white, faintly). */
export interface Flash {
  every: number;
  frames: number;
  alpha: number;
}

/** How white all of him is `frame` frames on: the flash's alpha while it is on, 0 between. */
export function flashAlpha(flash: Partial<Flash> | undefined, frame: number): number {
  if (!flash) return 0;
  const { every, frames, alpha } = { every: 30, frames: 3, alpha: 0.3, ...flash };
  const n = Math.max(1, every);
  return ((frame % n) + n) % n < frames ? alpha : 0;
}
