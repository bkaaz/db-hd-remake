/**
 * One aura for every drawing an animation plays (owner, 2026-12-07): worked
 * out round all of them laid over each other at their pivots, so its edge
 * stays still while the drawings change and only the aura's own life moves
 * it. Worked out round each drawing, it jumped every time the drawing did.
 * Where one drawing has him and another not, the field shows. Pure.
 */

import { auraOf, type AuraPx, type AuraStyle } from "./aura";

/** A drawing: which of its px he is, its size, its pivot. */
export interface Drawn {
  drawn: (x: number, y: number) => boolean;
  w: number;
  h: number;
  anchor: [number, number];
}

/** All of `drawings` laid at their pivots: which px are his in any, its size, and its pivot. */
export function laidOver(drawings: Drawn[]): Drawn {
  const left = Math.min(...drawings.map((d) => -d.anchor[0])), top = Math.min(...drawings.map((d) => -d.anchor[1]));
  const right = Math.max(...drawings.map((d) => d.w - d.anchor[0])), bottom = Math.max(...drawings.map((d) => d.h - d.anchor[1]));
  const drawn = (x: number, y: number) =>
    drawings.some((d) => {
      const [dx, dy] = [x + left + d.anchor[0], y + top + d.anchor[1]];
      return dx >= 0 && dy >= 0 && dx < d.w && dy < d.h && d.drawn(dx, dy);
    });
  return { drawn, w: right - left, h: bottom - top, anchor: [-left, -top] };
}

/** The aura of `drawings` together in phase `phase`, its px from the top left of them laid over (`laidOver`), and their pivot there. */
export function auraOfAll(drawings: Drawn[], style: AuraStyle, phase: number): { px: AuraPx[]; anchor: [number, number] } {
  const all = laidOver(drawings);
  const px = auraOf(all.drawn, all.w, all.h, style, phase);
  // where some drawing has him and this one may not: the field, under all of them
  const taken = new Set(px.filter((p) => !p.over).map((p) => `${p.x},${p.y}`));
  for (let y = 0; y < all.h; y++) for (let x = 0; x < all.w; x++) if (all.drawn(x, y) && !taken.has(`${x},${y}`)) px.push({ x, y, colour: style.colours[0] });
  return { px, anchor: all.anchor };
}
