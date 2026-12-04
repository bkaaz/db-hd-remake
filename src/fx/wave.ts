/**
 * A wave of energy as one body from the hands to a swollen front — the whole
 * of it the attack, rather than a bolt with a band drawn behind it as the
 * cartridge's beam is (`combat/band.ts`). Narrow at the hands and opening, as
 * the cartridge's band opens. Nothing of it is drawn behind the hands — that
 * is where the fighter's arms are — so a head still forming there (`launch.ts`)
 * is cut at them. Pure: a picture per frame.
 */

import { across, draw, halo, type Shape } from "./energy";
import { edgeAt, inStreak, type Flicker, type Streaks } from "./streaks";

export interface WaveLook {
  /** From the hands to the front of the head, px. */
  length: number;
  /** Half the body's height where it is fully open, px. */
  body: number;
  /** The head's radius, px — larger than `body` for the swollen front. */
  head: number;
  streaks: Streaks;
  flicker: Flicker;
}

/** How far up the length the body takes to open from its thinner start at the hands. */
const OPENING = 0.3;
const BASE_SHARE = 0.4;
const HEAD_GLARE = 1.5;

export function drawWave(look: WaveLook, frame: number): Shape {
  const reach = Math.ceil(Math.max(look.head, look.body) + look.flicker.amount) + 6;
  const height = 2 * reach + 1;
  const width = Math.max(1, Math.round(look.length + look.flicker.amount) + 4);
  const mid = reach;
  const headX = look.length - look.head;

  const picture = draw(width, height, (x, y) => {
    const dy = y - mid;
    const open = Math.min(1, x / Math.max(1, OPENING * look.length));
    const ease = open * open * (3 - 2 * open);
    // each edge moves on its own, so the body breathes rather than shifts
    const half = look.body * (BASE_SHARE + (1 - BASE_SHARE) * ease) + edgeAt(look.flicker, x, frame, dy < 0 ? 1 : 2);
    let bright = x <= headX ? Math.max(across(dy, half), halo(Math.abs(dy), half)) : 0;

    const dx = x - headX;
    const dist = Math.hypot(dx, dy);
    const around = (Math.atan2(dy, dx) + Math.PI) * look.head;
    const radius = look.head + edgeAt(look.flicker, around, frame, 3);
    // the head burns brighter than the body: white through most of it
    bright = Math.max(bright, dist <= radius ? Math.min(1, HEAD_GLARE * across(dist, radius)) : halo(dist, radius));

    // streaks dim the body's middle-to-rim, never its white core
    const d = Math.abs(dy) / Math.max(1, x > headX ? radius : half);
    if (bright > 0.3 && d > 0.25 && d < 0.95 && inStreak(look.streaks, x, y, frame)) bright -= look.streaks.dim;
    return bright;
  });
  return { picture, hands: [0, mid] };
}
