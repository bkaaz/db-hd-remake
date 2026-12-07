import { Sprite, Texture } from "pixi.js";
import file from "../../data/fx/auras.json";
import type { EntityDef } from "../entity/entityDef";
import { auraPhase, shapeOf, type AuraPx, type AuraStyle } from "./aura";
import { auraOfAll } from "./auraUnion";

/** The aura styles, as the Aura lab saves them. */
const STYLES = file.styles as unknown as Record<string, AuraStyle>;

/**
 * A fighter's aura on screen (`aura.ts`): in the style his state names
 * (`StateDef.aura`), worked out round every drawing his animation plays laid
 * over each other (`auraUnion.ts`) so it does not jump as they change,
 * behind him, going through its phases with his own frames. Each phase is
 * worked out once and kept as a picture.
 */
export class AuraView {
  readonly sprite = new Sprite();
  private frame = 0;
  private readonly pictures = new Map<string, { tex: Texture; left: number; top: number; anchor: [number, number] } | null>();

  constructor() {
    this.sprite.visible = false;
  }

  /** One of his own frames on: its phases go round while his state has an aura, and start again with the next. */
  step(on: boolean): void {
    this.frame = on ? this.frame + 1 : 0;
  }

  /** Behind `body`, as it stands: the aura of style `name` round drawings `frames` of `def` (his animation's), or none. */
  show(name: string | undefined, def: EntityDef, frames: string[], body: Sprite): void {
    const style = name ? STYLES[name] : undefined;
    const cuts = frames.map((id) => def.drawing.cuts[id]).filter((c) => c);
    if (!style || cuts.length === 0) return void (this.sprite.visible = false);
    const phase = auraPhase(style, this.frame);
    const key = `${def.name}/${name}/${frames.join(",")}/${phase}`;
    if (!this.pictures.has(key)) {
      const { px, anchor } = auraOfAll(cuts.map((cut) => ({ drawn: shapeOf(def.drawing.sheet, cut, style), w: cut.w, h: cut.h, anchor: cut.anchor })), style, phase);
      const pic = picture(px);
      this.pictures.set(key, pic && { ...pic, anchor });
    }
    const pic = this.pictures.get(key);
    if (!pic) return void (this.sprite.visible = false);
    this.sprite.texture = pic.tex;
    // their pivot, where it falls on the aura's picture
    this.sprite.anchor.set((pic.anchor[0] - pic.left) / pic.tex.width, (pic.anchor[1] - pic.top) / pic.tex.height);
    this.sprite.position.copyFrom(body.position);
    this.sprite.scale.copyFrom(body.scale);
    this.sprite.visible = true;
  }
}

/** The aura's px as a picture, and where its top left is from theirs. */
function picture(px: AuraPx[]): { tex: Texture; left: number; top: number } | null {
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
