import { cartridge } from "../cartridge/romFile";
import { drawDrawing } from "../rom/export";
import { drawingTables } from "../rom/fighterVariants";
import { INDEXED, readPalette } from "../rom/frame";
import { outerRing } from "./copied";
import type { ShockLook } from "./shock";

/**
 * The combo break's look's `copy` read from the cartridge: each drawing's
 * outermost ring (`copied.ts`) in its fighter's own colours, and how long it
 * shows. Read once, the first time it is asked for; until then, nothing.
 */

export interface CopiedFrame {
  px: { x: number; y: number; colour: number }[];
  frames: number;
}

let ready: CopiedFrame[] | null = null;
let asked = false;

/** The copied frames, or null while they are read (or the look copies none). */
export function copiedFrames(look: ShockLook): CopiedFrame[] | null {
  if (!look.copy) return null;
  if (!asked) {
    asked = true;
    void read(look.copy).then((frames) => (ready = frames));
  }
  return ready;
}

/** Which copied frame shows `frame` frames after it went off, or null once they are over. */
export function copiedAt(frames: CopiedFrame[], frame: number): CopiedFrame | null {
  for (const f of frames) {
    if (frame < f.frames) return frame >= 0 ? f : null;
    frame -= f.frames;
  }
  return null;
}

async function read(copy: NonNullable<ShockLook["copy"]>): Promise<CopiedFrame[]> {
  const rom = await cartridge();
  const t = drawingTables(rom, copy.fighter);
  if (!t) return [];
  const palette = readPalette(rom, t.palette);
  return copy.drawings.map(({ drawing, frames, band }) => ({
    frames,
    px: outerRing(drawDrawing(rom, t, drawing, undefined, INDEXED).image, band).map(({ x, y, index }) => {
      const [r, g, b] = palette[index];
      return { x, y, colour: (r << 16) | (g << 8) | b };
    }),
  }));
}
