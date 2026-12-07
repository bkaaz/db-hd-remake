/** The flash and the sweep over him in the Aura lab, laid as the game lays them (`src/fx/auraView.ts`). */

import type { AuraStyle } from "../../../src/fx/aura";
import { flashAlpha, sweepLights, sweepOf, sweepReach } from "../../../src/fx/auraSweep";

/** His px (`his`, a drawing `f.w` by `f.h` drawn at `bx`, `by`) white as the flash and the sweep light them `frame` frames on. */
export function drawLights(ctx: CanvasRenderingContext2D, his: (x: number, y: number) => boolean, f: { w: number; h: number }, style: AuraStyle, frame: number, bx: number, by: number, zoom: number): void {
  const white = (alpha: number, rows: [number, number], lit: (x: number, y: number) => boolean) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < f.w; x++) if (his(x, y) && lit(x, y)) ctx.fillRect((bx + x) * zoom, (by + y) * zoom, zoom, zoom);
    ctx.globalAlpha = 1;
  };
  const flash = flashAlpha(style.flash, frame);
  if (flash > 0) white(flash, [0, f.h], () => true);
  const sweep = sweepOf(style.sweep);
  if (sweep) white(sweep.alpha, sweepReach(sweep, frame, f.h), (x, y) => sweepLights(sweep, frame, f.h, x, y));
}
