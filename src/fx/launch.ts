/**
 * How a wave or a shot is fired, as one thing growing: the light at the hands
 * opens first, a ball swells out of it while still at the hands — touching
 * them from in front, so the two are one shape — and only then sets off,
 * still growing, the body drawn out behind it. A head that appeared whole a
 * few px ahead would pop. Pure: shares of the full look, by frame since it
 * was fired.
 */

export interface Launch {
  /** How far the flare at the hands has opened, 0..1. */
  flare: number;
  /** The head's and the body's size against their full size, 0..1. */
  size: number;
  /** How far the head has gone from the hands towards its full reach, 0..1. */
  reach: number;
}

/** Of the whole launch: the share spent swelling at the hands, the flare's share, and the size it swells to there. */
const FORM = 0.3;
const FLARE = 0.15;
const FORMED = 0.45;
/** Of the flight: the share by which the head has grown to its full size. */
const GROWN = 0.6;

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeInOut = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Where a launch `frames` long stands `t` frames after the fire; before it nothing, after it the full look. */
export function launchAt(t: number, frames: number): Launch {
  const u = clamp(t / Math.max(1, frames));
  const form = clamp(u / FORM);
  const fly = clamp((u - FORM) / (1 - FORM));
  return {
    flare: easeOut(clamp(u / FLARE)),
    size: fly > 0 ? FORMED + (1 - FORMED) * easeOut(clamp(fly / GROWN)) : FORMED * easeOut(form),
    reach: easeInOut(fly),
  };
}
