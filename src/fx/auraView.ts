import { Rectangle, Sprite, Texture } from "pixi.js";
import file from "../../data/fx/auras.json";
import type { EntityDef } from "../entity/entityDef";
import { auraPhase, shapeOf, type AuraPx, type AuraStyle } from "./aura";
import { sweepOf, sweepRows } from "./auraSweep";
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
  /** Over him: the rows of his drawing the sweep lights, all white. */
  readonly shine = new Sprite();
  private frame = 0;
  /** Each drawing as a white shape of its px, and the rows of it a sweep showed. */
  private readonly whites = new Map<string, Texture>();
  private readonly bands = new Map<string, Texture>();
  private readonly pictures = new Map<string, { tex: Texture; left: number; top: number; anchor: [number, number] } | null>();

  constructor() {
    this.sprite.visible = false;
    this.shine.visible = false;
  }

  /** One of his own frames on: its phases go round while his state has an aura, and start again with the next. */
  step(on: boolean): void {
    this.frame = on ? this.frame + 1 : 0;
  }

  /** Behind `body`, as it stands: the aura of style `name` round drawings `frames` of `def` (his animation's), or none; its sweep over drawing `shown`. */
  show(name: string | undefined, def: EntityDef, frames: string[], shown: string | undefined, body: Sprite): void {
    const style = name ? STYLES[name] : undefined;
    const cuts = frames.map((id) => def.drawing.cuts[id]).filter((c) => c);
    this.showSweep(style, def, shown, body);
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

  /** The sweep over `body`, showing drawing `shown` of `def`: the rows of it it covers, white, laid where they are on him. */
  private showSweep(style: AuraStyle | undefined, def: EntityDef, shown: string | undefined, body: Sprite): void {
    const sweep = sweepOf(style?.sweep);
    const cut = shown ? def.drawing.cuts[shown] : undefined;
    if (!sweep || !cut || !shown || !body.visible) return void (this.shine.visible = false);
    const [top, bottom] = sweepRows(sweep, this.frame, cut.h);
    if (bottom <= top) return void (this.shine.visible = false);
    const name = `${def.name}/${shown}`;
    if (!this.whites.has(name)) this.whites.set(name, white(def, cut, style!));
    const key = `${name}/${top}/${bottom}`;
    if (!this.bands.has(key)) this.bands.set(key, new Texture({ source: this.whites.get(name)!.source, frame: new Rectangle(0, top, cut.w, bottom - top) }));
    this.shine.texture = this.bands.get(key)!;
    // its rows, where they are on him: his pivot, moved up by the rows above them
    this.shine.pivot.set(cut.anchor[0], cut.anchor[1] - top);
    this.shine.position.copyFrom(body.position);
    this.shine.scale.copyFrom(body.scale);
    this.shine.alpha = sweep.alpha;
    this.shine.visible = true;
  }
}

/** A drawing of `def` as a white shape of his px (`shapeOf`: not the shadow under his feet): the clear ones round him stay clear. */
function white(def: EntityDef, cut: { x: number; y: number; w: number; h: number }, style: AuraStyle): Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [cut.w, cut.h];
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(cut.w, cut.h);
  const his = shapeOf(def.drawing.sheet, cut, style);
  for (let y = 0; y < cut.h; y++) for (let x = 0; x < cut.w; x++) if (his(x, y)) img.data.set([255, 255, 255, 255], (y * cut.w + x) * 4);
  ctx.putImageData(img, 0, 0);
  const tex = Texture.from(canvas);
  tex.source.scaleMode = "nearest";
  return tex;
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
