/**
 * The combo break's look, kept small (owner, 2026-12-06): a white ball fitted
 * round the drawing he bursts in and centred on it (`combat/burst.ts`),
 * swelling out from there by `grow`, then held up, flickering, while he is in
 * his charge — as Cell's Energy Field is — and shrinking away once he leaves
 * it, drawn behind him (owner, 2026-12-06: over him it hid him). He goes white as it goes off and fades back to his
 * colours over his charge. The ball is the blast's reach: what is seen is what hits. Rejected: a ball out of a fixed middle the size
 * of Cell's Energy Field; a ball fading as it grows, gone with the blast;
 * rays, a gathering sphere, streaks and rings round a
 * dark-rimmed sphere (git keeps them); a burst of his own outline. Pure: what
 * a frame shows; its numbers are `data/fx/combo-break.json`.
 */

export interface ShockLook {
  /**
   * Px of his drawing the ball grows past the drawing it starts fitted round —
   * the blast's reach — and the frames it takes; how bright it is, 0..1; px it
   * flickers by while held, every other frame; frames it takes to shrink away.
   */
  ball: { grow: number; frames: number; alpha: number; flicker: number; shrink: number };
  /** How white he starts, 0..1: back to his colours by the time his charge ends (owner, 2026-12-06). */
  body: { alpha: number };
  /** `#rrggbb`. */
  colour: string;
}

/**
 * The ball `frame` frames after it went off, from `start` px out to `reach`:
 * its radius and how much of it shows. Held till `released` (the frame he left
 * his charge; null while he is in it), then shrinking; null once gone.
 */
export function ballAt({ ball }: ShockLook, frame: number, start: number, reach: number, released: number | null): { radius: number; alpha: number } | null {
  if (frame < 0) return null;
  let radius = start + (reach - start) * Math.min(1, ball.frames > 1 ? frame / (ball.frames - 1) : 1);
  // held once grown, smaller every other frame
  if (frame >= ball.frames && (frame - ball.frames) % 2 === 1) radius -= ball.flicker;
  if (released !== null && frame >= released) {
    const t = (frame - released + 1) / Math.max(1, ball.shrink);
    if (t >= 1) return null;
    radius *= 1 - t;
  }
  return { radius, alpha: ball.alpha };
}

/** How white he is `frame` frames after it went off, 0..1, fading over the `held` frames he holds his charge. */
export function whiteness({ body }: ShockLook, frame: number, held: number): number {
  if (frame < 0 || frame >= held) return 0;
  return body.alpha * (1 - frame / held);
}

/** Frames after he lets go until the ball is gone. */
export const shrinkLast = (look: ShockLook): number => Math.max(1, look.ball.shrink);
