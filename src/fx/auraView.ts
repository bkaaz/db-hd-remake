import { Sprite, Texture } from "pixi.js";
import file from "../../data/fx/auras.json";
import type { EntityDef } from "../entity/entityDef";
import { auraOf, auraPhase, shapeOf, type AuraStyle } from "./aura";

/** The aura styles, as the Aura lab saves them. */
const STYLES = file.styles as unknown as Record<string, AuraStyle>;

/**
 * A fighter's aura on screen (`aura.ts`): worked out from the drawing he
 * shows, in the style his state names (`StateDef.aura`), behind him, going
 * through its phases with his own frames. Each drawing's phase is worked out
 * once and kept as a picture.
 */
export class AuraView {
  readonly sprite = new Sprite();
  private frame = 0;
  private readonly pictures = new Map<string, { tex: Texture; left: number; top: number } | null>();

  constructor() {
    this.sprite.visible = false;
  }

  /** One of his own frames on: its phases go round while his state has an aura, and start again with the next. */
  step(on: boolean): void {
    this.frame = on ? this.frame + 1 : 0;
  }

  /** Behind `body`, as it stands: the aura of style `name` round drawing `frameId` of `def`, or none. */
  show(name: string | undefined, def: EntityDef, frameId: string | undefined, body: Sprite): void {
    const style = name ? STYLES[name] : undefined;
    const cut = frameId ? def.drawing.cuts[frameId] : undefined;
    if (!style || !cut || !frameId) return void (this.sprite.visible = false);
    const phase = auraPhase(style, this.frame);
    const key = `${def.name}/${name}/${frameId}/${phase}`;
    if (!this.pictures.has(key)) this.pictures.set(key, picture(auraOf(shapeOf(def.drawing.sheet, cut, style), cut.w, cut.h, style, phase)));
    const pic = this.pictures.get(key);
    if (!pic) return void (this.sprite.visible = false);
    this.sprite.texture = pic.tex;
    // his drawing's pivot, where it falls on the aura's picture
    this.sprite.anchor.set((cut.anchor[0] - pic.left) / pic.tex.width, (cut.anchor[1] - pic.top) / pic.tex.height);
    this.sprite.position.copyFrom(body.position);
    this.sprite.scale.copyFrom(body.scale);
    this.sprite.visible = true;
  }
}

/** The aura's px as a picture, and where its top left is from the drawing's. */
function picture(px: { x: number; y: number; colour: string }[]): { tex: Texture; left: number; top: number } | null {
  if (px.length === 0) return null;
  const left = Math.min(...px.map((p) => p.x)), top = Math.min(...px.map((p) => p.y));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...px.map((p) => p.x)) - left + 1;
  canvas.height = Math.max(...px.map((p) => p.y)) - top + 1;
  const ctx = canvas.getContext("2d")!;
  for (const p of px) {
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - left, p.y - top, 1, 1);
  }
  const tex = Texture.from(canvas);
  tex.source.scaleMode = "nearest";
  return { tex, left, top };
}
