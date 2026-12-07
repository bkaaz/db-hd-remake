/**
 * A white band sweeping up through him while his aura is up, from his feet
 * to the top of his head and again (owner, 2026-12-07): it lights his own px,
 * not what is round him. Which rows it covers, frame by frame. Pure.
 */

/** A sweep: `every` frames from his feet to past his head, `tall` px of rows, as white as `alpha` (0–1). */
export interface Sweep {
  every: number;
  tall: number;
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

/** A style's sweep with what it leaves out filled in — a slider moved in the lab makes it with only that one — or none. */
export function sweepOf(sweep: Partial<Sweep> | undefined): Sweep | undefined {
  return sweep && { every: 40, tall: 6, alpha: 0.7, ...sweep };
}
