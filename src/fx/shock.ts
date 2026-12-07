import { DITHER_LEVELS, ditherKeeps } from "./dither";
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
   * Px of his drawing the ball grows past the drawing it is fitted round —
   * the blast's reach; `from`, the share of that fitted size it starts at
   * (owner, 2026-12-06: small, coming out from behind him); the frames it
   * takes to its reach; how bright its middle is,
   * 0..1, in its colour — what is left of his aura's (owner, 2026-12-06; 0: only its rim shows); px it
   * flickers by while held, every other frame; frames it holds once grown;
   * then px it spreads out by as it fades, over `fade` frames (owner,
   * 2026-12-06: it does not shrink). `blend: "add"` adds its middle as light,
   * as Cell's Energy Field's ball does (`combat/ball.ts`); else its colour.
   * `hole`: frames after it a hole opens in its middle, the arena showing
   * through, growing as the ball does — the ball a ring that thins and goes
   * (owner, 2026-12-07); 0 or none, no hole.
   */
  ball: { grow: number; from: number; frames: number; alpha: number; flicker: number; hold: number; spread: number; fade: number; blend?: string; hole?: number };
  /** How white he starts, 0..1: back to his colours by the time his charge ends (owner, 2026-12-06). */
  body: { alpha: number };
  /** `#rrggbb`. */
  colour: string;
  /**
   * Its edge, after Burst Limit's (owner, 2026-12-06): px wide, how bright,
   * 0..1, and its colour as the ball's made darker (below 0) or lighter
   * (above 0), -1..1 — never BL's black rim. Drawn in whole px, as Vegeta's
   * charge draws its ring (drawings 25, 26): thick while the ball grows and
   * holds, one px as it goes, in this colour throughout.
   */
  rim: { width: number; alpha: number; shade: number };
  /** Degrees each side of straight up and straight down where its ring is not drawn — none over his hair's top, none under his feet (owner, 2026-12-07). */
  gaps?: { top: number; bottom: number };
  /**
   * The ball drawn in whole px of his drawing, in its colour as it is (owner,
   * 2026-12-07: more pixel, more minimal): its size changing every `step`
   * frames, as the SNES's moves seldom go at 60, and fading by `dither`ing
   * its px away (`dither.ts`) rather than through. `step` 0: drawn smooth.
   */
  pixel?: { step: number; dither: boolean };
  /** The arena dimmed as it goes off and lit again as he leaves his charge (owner, 2026-12-07), as Saiyan Meteor's `$37` dims it (`screen.ts`). */
  dim?: boolean;
  /** More rings after the first, `apart` frames after one another — its rim only, each living as the first does. */
  echo?: { count: number; apart: number };
  /**
   * A test (owner, 2026-12-06): another fighter's effect copied out of his
   * drawings (`copied.ts`) — Vegeta's charge-start ring, 25 then 26 — shown,
   * centred on him, as long as each says, as it goes off.
   */
  copy?: { fighter: string; drawings: { drawing: number; frames: number; band: number }[] };
}

/**
 * The ball `frame` frames after it went off, from `start` px out to `reach`:
 * its radius and how much of it is left to show, 0..1. Grown, it holds a while, then spreads
 * out and fades — sooner if he leaves his charge first (`released`, the frame
 * he left; null while he is in it); null once gone.
 */
export function ballAt({ ball }: ShockLook, frame: number, start: number, reach: number, released: number | null): { radius: number; shown: number } | null {
  if (frame < 0) return null;
  const first = start * ball.from;
  const grownAt = (f: number) => first + (reach - first) * Math.min(1, ball.frames > 1 ? f / (ball.frames - 1) : 1);
  const goes = Math.min(ball.frames + ball.hold, released ?? Infinity);
  if (frame >= goes) {
    const t = (frame - goes) / Math.max(1, ball.fade);
    if (t >= 1) return null;
    // out from the size it had when it began to go
    return { radius: grownAt(goes) + ball.spread * t, shown: 1 - t };
  }
  let radius = grownAt(frame);
  // held once grown, smaller every other frame
  if (frame >= ball.frames && (frame - ball.frames) % 2 === 1) radius -= ball.flicker;
  return { radius, shown: 1 };
}

/** How white he is `frame` frames after it went off, 0..1, fading over the `held` frames he holds his charge. */
export function whiteness({ body }: ShockLook, frame: number, held: number): number {
  if (frame < 0 || frame >= held) return 0;
  return body.alpha * (1 - frame / held);
}

/** Frames from it going off until the ball is gone, held to its end. */
export const ballLast = ({ ball }: ShockLook): number => ball.frames + ball.hold + Math.max(1, ball.fade);

/** `#rrggbb` taken `shade` of the way to black (below 0) or to white (above 0). */
export function shaded(colour: string, shade: number): string {
  const c = parseInt(colour.slice(1), 16);
  const to = shade < 0 ? 0 : 255;
  const t = Math.min(1, Math.abs(shade));
  const one = (v: number) => Math.round(v + (to - v) * t);
  const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(one);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** The ring a frame draws: px wide — one as it spreads and goes — and its colour, the same all through (owner, 2026-12-06; it turned his aura's colour as it went). */
export function rimAt(look: ShockLook, shown: number): { width: number; colour: string } {
  return { width: shown < 1 ? Math.min(1, look.rim.width) : look.rim.width, colour: shaded(look.colour, look.rim.shade) };
}

/** The whole px of a ring `width` px wide inside a circle of `radius` round 0, 0, as x, y offsets — crisp, as a drawing's. */
export function ringPixels(radius: number, width: number): [number, number][] {
  const out: [number, number][] = [];
  const r = Math.round(radius);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d <= radius && d > radius - width) out.push([x, y]);
    }
  }
  return out;
}

/** The frames each ring is at, `frame` frames after it went off: the first, then each echo after it, those not out yet left off. */
export function ringFrames(look: ShockLook, frame: number): number[] {
  const out = [frame];
  for (let i = 1; i <= (look.echo?.count ?? 0); i++) if (frame - i * look.echo!.apart >= 0) out.push(frame - i * look.echo!.apart);
  return out;
}

/**
 * The hole in the ball's middle `frame` frames after it went off: the radius
 * the ball had `hole` frames before, all of it once that ball has gone;
 * 0 before the hole opens, or with none.
 */
export function holeAt(look: ShockLook, frame: number, start: number, reach: number, released: number | null): number {
  const late = look.ball.hole ?? 0;
  if (late <= 0 || frame < late) return 0;
  const was = ballAt(look, frame - late, start, reach, released === null ? null : released - late);
  return was ? was.radius : Infinity;
}

/** The ball's px `frame` frames after it went off, in px of his drawing from its middle: its ring round the hole, stepped and dithered as `pixel` says. */
/** Whether px `x`, `y` from its middle (y down) is out of its gaps, and drawn. */
export function outOfGaps(look: ShockLook, x: number, y: number): boolean {
  if (!look.gaps) return true;
  // degrees from straight up
  const from = (Math.atan2(Math.abs(x), -y) * 180) / Math.PI;
  return from >= look.gaps.top && from <= 180 - look.gaps.bottom;
}

export function ballPixels(look: ShockLook, frame: number, start: number, reach: number, released: number | null): [number, number][] {
  const step = Math.max(1, look.pixel?.step ?? 1);
  const at = frame - (frame % step);
  const ball = ballAt(look, at, start, reach, released);
  if (!ball) return [];
  const hole = Math.min(ball.radius, holeAt(look, at, start, reach, released));
  const px = ringPixels(ball.radius, hole > 0 ? ball.radius - hole : ball.radius + 1).filter(([x, y]) => outOfGaps(look, x, y));
  if (!look.pixel?.dither || ball.shown >= 1) return px;
  const level = Math.round(ball.shown * DITHER_LEVELS);
  return px.filter(([x, y]) => ditherKeeps(level, x, y));
}
