/**
 * Two dashes that meet clash (audit 2026-11-29, §5; owner, 2026-11-30): both
 * thrown back, nobody hit — cheap, and very Dragon Ball. A body flying a dash
 * says so (`clashes`); they meet once their anchors are closer than `RANGE`.
 *
 * Pure: the fighters ask it every frame before pushing their bodies apart.
 */

/** Sprite px between the two anchors at which two dashes meet: past where a homing dash sets him down (its `stop`), or two would land before they ever met. */
export const RANGE = 80;

/** What the clash reads of a body. */
export interface Dashing {
  x: number;
  clashes: boolean;
}

/** Whether two bodies are two dashes meeting, `scale` world px a sprite px. */
export function clashing(a: Dashing, b: Dashing, scale: number): boolean {
  return a.clashes && b.clashes && Math.abs(a.x - b.x) / scale < RANGE;
}
