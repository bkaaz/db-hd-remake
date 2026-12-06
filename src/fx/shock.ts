/**
 * The combo break's look, kept small (owner, 2026-12-06): a white ball fitted
 * round the drawing he bursts in and centred on it (`combat/burst.ts`),
 * swelling out from there by `grow`, then held up a while, flickering, as
 * Cell's Energy Field is, then spreading out and fading — drawn behind him (owner, 2026-12-06: over him it hid him). He goes white as it goes off and fades back to his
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
   * flickers by while held, every other frame; frames it holds once grown;
   * then px it spreads out by as it fades, over `fade` frames (owner,
   * 2026-12-06: it does not shrink).
   */
  ball: { grow: number; frames: number; alpha: number; flicker: number; hold: number; spread: number; fade: number };
  /** How white he starts, 0..1: back to his colours by the time his charge ends (owner, 2026-12-06). */
  body: { alpha: number };
  /** `#rrggbb`. */
  colour: string;
}

/**
 * The ball `frame` frames after it went off, from `start` px out to `reach`:
 * its radius and how much of it shows. Grown, it holds a while, then spreads
 * out and fades — sooner if he leaves his charge first (`released`, the frame
 * he left; null while he is in it); null once gone.
 */
export function ballAt({ ball }: ShockLook, frame: number, start: number, reach: number, released: number | null): { radius: number; alpha: number } | null {
  if (frame < 0) return null;
  const grownAt = (f: number) => start + (reach - start) * Math.min(1, ball.frames > 1 ? f / (ball.frames - 1) : 1);
  const goes = Math.min(ball.frames + ball.hold, released ?? Infinity);
  if (frame >= goes) {
    const t = (frame - goes) / Math.max(1, ball.fade);
    if (t >= 1) return null;
    // out from the size it had when it began to go
    return { radius: grownAt(goes) + ball.spread * t, alpha: ball.alpha * (1 - t) };
  }
  let radius = grownAt(frame);
  // held once grown, smaller every other frame
  if (frame >= ball.frames && (frame - ball.frames) % 2 === 1) radius -= ball.flicker;
  return { radius, alpha: ball.alpha };
}

/** How white he is `frame` frames after it went off, 0..1, fading over the `held` frames he holds his charge. */
export function whiteness({ body }: ShockLook, frame: number, held: number): number {
  if (frame < 0 || frame >= held) return 0;
  return body.alpha * (1 - frame / held);
}

/** Frames from it going off until the ball is gone, held to its end. */
export const ballLast = ({ ball }: ShockLook): number => ball.frames + ball.hold + Math.max(1, ball.fade);
