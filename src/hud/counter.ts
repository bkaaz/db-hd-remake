import { smallDots, smallWidth, textDots, textWidth } from "./font";
import { hitsWord, type Shown } from "./hits";

/**
 * The hit counter, drawn under the panel of whoever lands the combo, after
 * Burst Limit's: "N HITS" over "N DAMAGE" in the small font, the numbers
 * ending where the words begin, so the words stand in a column.
 */

/** Lower, by the middle of his half, clear of his panel (owner, 2026-12-02, from the HUD lab). */
const TOP = 92;
/** From his own edge. */
const EDGE = 24;
/** A line's height and the gap under it. */
const LINE = 10;
const GAP = 4;
/** Its lowest pixel, outline included: the HUD's canvas reaches this far. */
export const COUNTER_BOTTOM = TOP + 2 * LINE;

/** For this many frames after a hit the counter stands a pixel higher, and its count grows a little: in the names' 5 × 7 (owner, 2026-12-02 — twice the size was too much). */
const FRESH = 4;

const WHITE = "#ffffff";
/** Up to each count of hits, the numbers' colour: whiter to redder as the combo grows (owner, 2026-12-02, from the HUD lab). */
const HEAT: [below: number, colour: string][] = [[5, WHITE], [10, "#ffff6b"], [20, "#ffad10"], [Infinity, "#e73100"]];

/** The colour a combo of `hits` paints its numbers; the words stay white. */
export function heatOf(hits: number): string {
  return HEAT.find(([below]) => hits < below)![1];
}

export function drawCounter(g: CanvasRenderingContext2D, side: 0 | 1, s: Shown): void {
  const rows = [[String(s.hits), hitsWord(s.hits)], [String(s.damage), "DAMAGE"]];
  const numbers = Math.max(...rows.map(([n]) => smallWidth(n)));
  const wide = numbers + GAP + Math.max(...rows.map(([, w]) => smallWidth(w)));
  const left = side ? g.canvas.width - EDGE - wide : EDGE;
  const heat = heatOf(s.hits);
  const fresh = s.since < FRESH;
  const top = TOP - (fresh ? 1 : 0);
  rows.forEach(([n, w], i) => {
    const y = top + i * LINE;
    const end = left + numbers;
    // the count popped grows up and away from the words, its foot on the line's
    if (fresh && i === 0) write(g, textDots(n), end - textWidth(n), y - 1, heat);
    else write(g, smallDots(n), end - smallWidth(n), y, heat);
    write(g, smallDots(w), end + GAP, y, WHITE);
  });
}

/** Outlined in black, as the names are. */
function write(g: CanvasRenderingContext2D, dots: [number, number][], x: number, y: number, colour: string): void {
  g.fillStyle = "#000000";
  for (const [a, b] of dots) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) g.fillRect(x + a + dx, y + b + dy, 1, 1);
  g.fillStyle = colour;
  for (const [a, b] of dots) g.fillRect(x + a, y + b, 1, 1);
}
