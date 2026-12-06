/**
 * The still picture an effect is tried on over: an arena as the fight's
 * camera shows it at rest, and fighters each standing in one drawing — all
 * from the cartridge, as the game draws them. Nothing moves but the effect.
 */

import { toCanvas } from "../../../src/cartridge/canvas";
import { arenaImages } from "../../../src/cartridge/romBackdrops";
import { cartridge } from "../../../src/cartridge/romFile";
import { drawFighter } from "../../../src/cartridge/romSheets";
import { readData } from "../../../src/data/files";
import type { FrameDef } from "../../../src/entity/entityFile";
import { VIEW } from "../../../src/view";
import { WORLD } from "../../../src/stage";

/** The camera at rest: the world's middle, nothing risen. */
const CAMERA_X = (WORLD.width - VIEW.width) / 2;
/** Where feet stand on the screen. */
export const FLOOR = WORLD.floor;

/** One fighter in one drawing: `x` on the screen, facing right (1) or left (-1). */
export interface Figure {
  fighter: string;
  frame: string;
  x: number;
  facing: 1 | -1;
}

interface Sheet {
  canvas: HTMLCanvasElement;
  frames: Record<string, FrameDef>;
}

export class Scene {
  private back: HTMLCanvasElement | null = null;
  private readonly sheets = new Map<string, Sheet | null>();

  /** The arena in `time`, drawn once; no arena is the plain colour. */
  async setArena(name: string, time: string): Promise<void> {
    this.back = null;
    if (!name) return;
    const rom = await cartridge();
    const file = await readData<{ layers: { name: string; scroll: [number, number] }[] }>(`arenas/${name}/arena.json`);
    const pictures = arenaImages(rom, name, time);
    if (!file || !pictures) return;
    const back = document.createElement("canvas");
    back.width = VIEW.width;
    back.height = VIEW.height;
    const ctx = back.getContext("2d")!;
    // each layer where the game puts it for this camera (`arena/arena.ts`)
    for (const { name: layer, scroll: [speed, offset] } of file.layers) {
      const picture = pictures[layer];
      if (picture) ctx.drawImage(toCanvas(picture), -(Math.floor(CAMERA_X * speed) + offset), 0);
    }
    this.back = back;
  }

  /** A fighter's drawings, read from the cartridge once. */
  async load(fighter: string): Promise<void> {
    if (this.sheets.has(fighter)) return;
    const drawn = drawFighter(await cartridge(), fighter);
    this.sheets.set(fighter, drawn && { canvas: toCanvas(drawn.sheet), frames: drawn.frames });
  }

  /** The drawings a fighter has, by id. */
  framesOf(fighter: string): string[] {
    return Object.keys(this.sheets.get(fighter)?.frames ?? {}).filter((id) => !id.startsWith("shadow"));
  }

  /** `colour`, the arena over it unless `bare` (the arena whitened), at `zoom` screen px a game px. */
  drawBack(ctx: CanvasRenderingContext2D, zoom: number, colour: string, bare = false): void {
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, VIEW.width * zoom, VIEW.height * zoom);
    if (this.back && !bare) ctx.drawImage(this.back, 0, 0, VIEW.width * zoom, VIEW.height * zoom);
  }

  drawFigure(ctx: CanvasRenderingContext2D, zoom: number, { fighter, frame, x, facing }: Figure): void {
    const sheet = this.sheets.get(fighter);
    const f = sheet?.frames[frame];
    if (!sheet || !f) return;
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(x, FLOOR);
    ctx.scale(facing, 1);
    ctx.drawImage(sheet.canvas, f.x, f.y, f.w, f.h, -f.anchor[0], -f.anchor[1], f.w, f.h);
    ctx.restore();
  }
}
