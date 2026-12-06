import { Rectangle, Texture } from "pixi.js";
import type { Sounds } from "../audio/sounds";
import type { StatesFile } from "./states";
import type { CommandDef } from "../input/command";
import { cartridge } from "../cartridge/romFile";
import { readEntity } from "../data/files";
import { onceByName } from "../data/once";
import { drawFighter, drawSpawnLook, type Drawn } from "../cartridge/romSheets";
import { toCanvas } from "../cartridge/canvas";
import type { Rgba } from "../sprites/png";
import {
  DEFAULT_ATTRIBUTES,
  type Anim,
  type Attributes,
  type Box,
  type EntityFile,
  type FrameDef,
  type Step,
} from "./entityFile";

// The on-disk shapes live one file over, PixiJS-free so the editor and the
// scripts can share them; re-exported because this is where the game reaches
// for them, and an entity's loaded form is the same data plus textures.
export type { Anim, Attributes, Box, EntityFile, FrameDef, Step };
export { DEFAULT_ATTRIBUTES };

/**
 * Loading side of the entity data format (docs/data-format.md). The dev-server
 * plugin assembles `data/entities/<name>/*.json` into one object at
 * `/api/entity`; here we turn that into an `EntityDef` — the immutable
 * definition (textures, animations, states) shared by every live `Entity`.
 *
 * The *shape* of what is on disk is `entityFile.ts`; this is the loading half.
 */

/** One frame ready to draw: sub-texture plus its pivot. */
export interface FrameTex {
  tex: Texture;
  anchor: [number, number];
  w: number;
  h: number;
  /** `FrameDef.shadow`. */
  shadow?: boolean;
}

/** An authored entity, loaded and ready to instantiate. */
export interface EntityDef {
  name: string;
  frames: Map<string, FrameTex>;
  animations: Record<string, Anim>;
  states: StatesFile | null;
  sounds: Sounds;
  attributes: Attributes;
  /** The cartridge's command table; empty for an entity of ours. */
  commands: CommandDef[];
  /** Each palette variant's sheet, cut into the same frames as `frames`. */
  variants: Map<string, Map<string, Texture>>;
  /** The sheet as pixels and where each frame is on it: what measures a drawing (the combo break's `roundOf`). */
  drawing: { sheet: Rgba; cuts: Record<string, FrameDef> };
}

/** An entity read, its sheet drawn from the ROM and cut into textures — once a page, shared by every scene (`data/once.ts`). */
export const loadEntityDef = onceByName(drawEntityDef);

async function drawEntityDef(name: string): Promise<EntityDef> {
  const data = await readEntity(name);
  if (!data) throw new Error(`no entity "${name}" in data/`);

  const drawn = await drawnFrom(data);
  const sheet = texture(drawn.sheet);

  // the committed frames, and our own drawings made from them
  const cuts = { ...(data.frames ?? {}), ...drawn.added };
  const frames = new Map<string, FrameTex>();
  for (const [id, f] of Object.entries(cuts)) {
    frames.set(id, {
      tex: new Texture({ source: sheet.source, frame: new Rectangle(f.x, f.y, f.w, f.h) }),
      anchor: f.anchor,
      w: f.w,
      h: f.h,
      shadow: f.shadow,
    });
  }

  const attributes = { ...DEFAULT_ATTRIBUTES, ...(data.attributes ?? {}) };
  // the same rectangles on a sheet drawn in another palette (npm run rom -- export)
  const variants = new Map<string, Map<string, Texture>>();
  for (const name of attributes.palettes) {
    const variant = texture(drawn.variant(name));
    const cut = new Map<string, Texture>();
    for (const [id, f] of Object.entries(cuts)) {
      cut.set(id, new Texture({ source: variant.source, frame: new Rectangle(f.x, f.y, f.w, f.h) }));
    }
    variants.set(name, cut);
  }

  return {
    name: data.name,
    frames,
    animations: data.animations ?? {},
    states: data.states ?? null,
    sounds: data.sounds ?? {},
    attributes,
    commands: data.commands?.commands ?? [],
    variants,
    drawing: { sheet: drawn.sheet, cuts },
  };
}

/** A fighter's or a spawn's pictures, drawn from the cartridge (ADR 0090). */
async function drawnFrom(data: EntityFile): Promise<Drawn> {
  if (data.look) return drawSpawnLook(await cartridge(), data.look);
  const drawn = drawFighter(await cartridge(), data.name, data.palettes, data.drawings);
  if (!drawn) throw new Error(`${data.name}: neither a fighter of the cartridge nor a spawn with a look.json`);
  return drawn;
}

function texture(image: Rgba): Texture {
  const sheet = Texture.from(toCanvas(image));
  sheet.source.scaleMode = "nearest";
  return sheet;
}
