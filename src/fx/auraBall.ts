/**
 * The contour aura filling out toward a ball round all of him (owner,
 * 2026-12-07): close by him it keeps to his outline; past `from` px off him
 * more px no longer move it off him but fill it out toward the ball — its
 * middle his, reaching his farthest px and `from` beyond — its flames dying
 * back, and by `full` it is only that ball. Each px's distance from him is
 * mixed with its distance from the ball, so the change is smooth. Pure.
 */

/** From how many px off him it starts to round out, and by how many it is a ball. */
export interface Ball {
  from: number;
  full: number;
  /** How much of the way to his farthest px the ball reaches, 1 if left out: the combo break's 0.85, its ring's start (owner, 2026-12-07). */
  reach?: number;
}

/** How much of a ball it is at `size` px off him: 0 his outline, 1 a ball. */
export function ballShare(ball: Ball | undefined, size: number): number {
  if (!ball) return 0;
  if (ball.full <= ball.from) return size >= ball.full ? 1 : 0;
  return Math.min(1, Math.max(0, (size - ball.from) / (ball.full - ball.from)));
}

/** `far` — each px's distance from `shape` (`W` by `H`) — mixed `share` of the way toward its distance from the ball round `shape`, reaching `fit` of the way to its farthest px: 0 inside it. */
export function towardBall(far: Float64Array, shape: Uint8Array, W: number, H: number, share: number, fit = 1): Float64Array {
  if (share <= 0) return far;
  let left = W, right = 0, top = H, bottom = 0;
  for (let i = 0; i < W * H; i++) if (shape[i]) [left, right, top, bottom] = [Math.min(left, i % W), Math.max(right, i % W), Math.min(top, Math.floor(i / W)), Math.max(bottom, Math.floor(i / W))];
  const [cx, cy] = [(left + right + 1) / 2, (top + bottom + 1) / 2];
  // it reaches his farthest px
  let reach = 0;
  for (let i = 0; i < W * H; i++) if (shape[i]) reach = Math.max(reach, Math.hypot((i % W) + 0.5 - cx, Math.floor(i / W) + 0.5 - cy));
  reach *= fit;
  return far.map((d, i) => {
    const off = Math.max(0, Math.hypot((i % W) + 0.5 - cx, Math.floor(i / W) + 0.5 - cy) - reach);
    return (1 - share) * d + share * off;
  });
}

/** Spreading out at its end: from `at` frames into the aura, over `frames`, `spread` px wider round its middle and fading to nothing (owner, 2026-12-07: as the combo break's ball did). */
export interface SpreadOut {
  at: number;
  frames: number;
  spread: number;
}

/** How far it has spread, px, and how much of it is left `frame` frames into the aura; null before it spreads. */
export function spreadOut(out: SpreadOut | undefined, frame: number): { by: number; left: number } | null {
  if (!out || frame < out.at) return null;
  const k = Math.min(1, (frame - out.at + 1) / Math.max(1, out.frames));
  return { by: out.spread * k, left: 1 - k };
}
