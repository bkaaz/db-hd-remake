/**
 * The combo break's look, kept small (owner, 2026-12-06): a white ball fitted
 * round the drawing he bursts in and centred on it (`combat/burst.ts`),
 * swelling out from there by `grow` and fading as it grows, while he goes
 * white and fades back to his colours with it. The ball is the blast's reach:
 * what is seen is what hits. Rejected: a ball out of a fixed middle the size
 * of Cell's Energy Field; rays, a gathering sphere, streaks and rings round a
 * dark-rimmed sphere (git keeps them); a burst of his own outline. Pure: what
 * a frame shows; its numbers are `data/fx/combo-break.json`.
 */

export interface ShockLook {
  /** Px of his drawing the ball grows past the drawing it starts fitted round — the blast's reach; frames it takes; how bright it starts, 0..1, fading to nothing as it gets there. */
  ball: { grow: number; frames: number; alpha: number };
  /** Frames he takes from white back to his colours, and how white he starts, 0..1. */
  body: { frames: number; alpha: number };
  /** `#rrggbb`. */
  colour: string;
}

/** The ball `frame` frames after it went off, from `start` px out to `reach`: its radius and how much of it shows; null once gone. */
export function ballAt({ ball }: ShockLook, frame: number, start: number, reach: number): { radius: number; alpha: number } | null {
  if (frame < 0 || frame >= ball.frames) return null;
  const t = ball.frames > 1 ? frame / (ball.frames - 1) : 1;
  return { radius: start + (reach - start) * t, alpha: ball.alpha * (1 - frame / ball.frames) };
}

/** How white he is `frame` frames after it went off, 0..1. */
export function whiteness({ body }: ShockLook, frame: number): number {
  if (frame < 0 || frame >= body.frames) return 0;
  return body.alpha * (1 - frame / body.frames);
}

/** Frames until the last of it is gone. */
export const shockLast = (look: ShockLook): number => Math.max(look.ball.frames, look.body.frames);
