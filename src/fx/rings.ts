/**
 * The rings that close the combo break's blast (`shock.ts`): white, hollow,
 * running out from the body to the blast's reach and fading as they go — one after another, so the reach
 * reads as a wave rather than a flash (owner, 2026-12-06). What is drawn is
 * the reach the blast strikes in (`StateDef.blast`), so what is seen is what
 * hits. Pure: the rings of a frame.
 */

/** One ring as drawn: sprite px, and 0..1 of white added. */
export interface Ring {
  radius: number;
  width: number;
  alpha: number;
}

/** Rings in a shock, and the frames between one and the next. */
const COUNT = 3;
const APART = 3;
/** Frames a ring takes to reach the edge. */
const LIFE = 14;
/** Radius a ring starts at: out of the body's middle, not a point. */
const FIRST = 6;
/** Its line at the start and at the edge, px. */
const THICK = 4;
const THIN = 1;

/** The rings `frame` frames into a shock of `reach` px: none before it, none once the last is gone. */
export function ringsAt(frame: number, reach: number): Ring[] {
  const rings: Ring[] = [];
  for (let i = 0; i < COUNT; i++) {
    const t = (frame - i * APART) / LIFE;
    if (t < 0 || t >= 1) continue;
    // fast out, slowing at the edge
    const out = 1 - (1 - t) * (1 - t);
    rings.push({ radius: FIRST + (reach - FIRST) * out, width: THICK + (THIN - THICK) * t, alpha: (1 - t) * (i === 0 ? 1 : 0.7) });
  }
  return rings;
}

/** Frames until the last ring of a shock is gone. */
export const RINGS_LAST = (COUNT - 1) * APART + LIFE;
