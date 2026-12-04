/**
 * A shot with a tail: a white-hot ball with a ragged corona at the front, and
 * behind it a tail that thins to nothing and dims the further back it
 * reaches. Here the ball is the attack and the tail only shows where it came
 * from — the cartridge's beam in shape, drawn as one picture. Pure: a picture
 * per frame.
 */

import { across, draw, halo, type Shape } from "./energy";
import { edgeAt, inStreak, type Flicker, type Streaks } from "./streaks";

export interface ShotLook {
  /** The tail's length behind the ball's centre, px. */
  tail: number;
  /** The ball's radius, px. */
  ball: number;
  /** Down the tail: a positive speed streams back from the ball. */
  streaks: Streaks;
  flicker: Flicker;
}

/** The tail's height at the ball, as a share of the ball's; and how sharply it thins (1 straight). */
const TAIL_SHARE = 0.85;
const TAIL_CURVE = 1.2;
/** How bright the far end of the tail stays against the ball end. */
const TAIL_FAR = 0.45;
const CORONA = 2;

export function drawShot(look: ShotLook, frame: number): Shape {
  const reach = Math.ceil(look.ball + CORONA + look.flicker.amount) + 5;
  const height = 2 * reach + 1;
  const ballX = Math.round(look.tail);
  // nothing behind the hands, where the fighter's arms are: a ball forming there is cut at them
  const width = ballX + reach + 1;
  const mid = reach;
  // the tail's streaks run away from the ball: mirrored, so `speed` reads the same as the wave's
  const back = { ...look.streaks, speed: -look.streaks.speed };

  const picture = draw(width, height, (x, y) => {
    const dy = y - mid;
    let bright = 0;
    if (x <= ballX) {
      const along = x / Math.max(1, ballX);
      const half = look.ball * TAIL_SHARE * Math.pow(along, TAIL_CURVE) + along * edgeAt(look.flicker, x, frame, dy < 0 ? 4 : 5);
      bright = Math.max(across(dy, half), halo(Math.abs(dy), half, 2)) * (TAIL_FAR + (1 - TAIL_FAR) * along);
      const d = half > 0 ? Math.abs(dy) / half : 1;
      if (bright > 0.2 && d > 0.2 && inStreak(back, x, y, frame)) bright -= look.streaks.dim;
    }
    const dx = x - ballX;
    const around = (Math.atan2(dy, dx) + Math.PI) * look.ball;
    const radius = look.ball + CORONA / 2 + edgeAt({ ...look.flicker, amount: look.flicker.amount + CORONA / 2 }, around, frame, 6);
    const dist = Math.hypot(dx, dy);
    // a ball is white through most of it, the blue only a rim
    bright = Math.max(bright, dist <= radius ? Math.min(1, 1.9 * across(dist, radius, 0.05)) : halo(dist, radius));
    return bright;
  });
  return { picture, hands: [0, mid] };
}
