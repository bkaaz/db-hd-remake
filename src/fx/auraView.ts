import { Sprite, Texture } from "pixi.js";
import file from "../../data/fx/auras.json";
import type { EntityDef } from "../entity/entityDef";
import { auraPhase, boundsOf, grownStyle, resized, shapeOf, sizeOf, wholeStyle, type AuraPx, type AuraStyle } from "./aura";
import { flashAlpha, sweepLights, sweepOf, sweepReach, type Sweep } from "./auraSweep";
import { auraOfAll } from "./auraUnion";
import { spreadOut, type SpreadOut } from "./auraBall";

/** How a state shapes its aura (`StateDef`): `size` px farther off, grown, or whole from `after` frames in. */
export interface Grown {
  size?: number;
  grow?: { from: number; frames: number };
  whole?: boolean | number;
  after?: number;
  out?: SpreadOut;
}

/** What of `st` shapes its aura. */
export const grownBy = (st: { auraSize?: number; auraGrow?: { from: number; frames: number }; auraWhole?: boolean | number; auraAfter?: number; auraOut?: SpreadOut } | undefined): Grown => ({ size: st?.auraSize, grow: st?.auraGrow, whole: st?.auraWhole, after: st?.auraAfter, out: st?.auraOut });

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
  /** Over him: all of his drawing white, while the flash is on. */
  readonly flash = new Sprite();
  private frame = 0;
  /** The px of a drawing a sweep lit, each time it showed them. */
  private readonly bands = new Map<string, Texture>();
  private readonly pictures = new Map<string, { tex: Texture; left: number; top: number; anchor: [number, number]; over: AuraPx[] } | null>();
  /** Over him: what of the aura lies on him (the spikes on him). */
  readonly over = new Sprite();
  private readonly overs = new Map<string, { tex: Texture; left: number; top: number } | null>();

  constructor() {
    this.sprite.visible = false;
    this.shine.visible = false;
    this.flash.visible = false;
    this.over.visible = false;
  }

  /** One of his own frames on: its phases go round while his state has an aura, and start again with the next. */
  step(on: boolean): void {
    this.frame = on ? this.frame + 1 : 0;
  }

  /** Behind `body`, as it stands: the aura of style `name` — as `how` says its state shapes it — round drawings `frames` of `def` (his animation's), or none; its sweep over drawing `shown`. */
  show(name: string | undefined, how: Grown, def: EntityDef, frames: string[], shown: string | undefined, body: Sprite): void {
    // not yet: his flash before it
    const style = this.frame < (how.after ?? 0) ? undefined : this.styleAt(name, how, this.frame);
    const cuts = frames.map((id) => def.drawing.cuts[id]).filter((c) => c);
    this.showSweep(style, def, shown, body);
    this.showFlash(style, def, shown, body);
    if (!style || !name || cuts.length === 0) return void (this.sprite.visible = this.over.visible = false);
    const key = this.work(def, name, style, frames, auraPhase(style, this.frame));
    const pic = this.pictures.get(key);
    this.showOver(pic, key, def, shown, body);
    if (!pic) return void (this.sprite.visible = false);
    this.sprite.texture = pic.tex;
    // their pivot, where it falls on the aura's picture
    this.sprite.anchor.set((pic.anchor[0] - pic.left) / pic.tex.width, (pic.anchor[1] - pic.top) / pic.tex.height);
    this.sprite.position.copyFrom(body.position);
    this.sprite.scale.copyFrom(body.scale);
    this.sprite.alpha = 1;
    this.sprite.visible = true;
    const out = spreadOut(how.out, this.frame);
    if (!out) return;
    if (out.left <= 0) return void (this.sprite.visible = this.over.visible = false);
    // spread round its middle: the picture's middle, where it is on him
    const [w, h] = [pic.tex.width, pic.tex.height];
    const grow = 1 + (2 * out.by) / Math.max(w, h);
    this.sprite.anchor.set(0.5, 0.5);
    this.sprite.position.set(body.position.x + (pic.left + w / 2 - pic.anchor[0]) * body.scale.x, body.position.y + (pic.top + h / 2 - pic.anchor[1]) * body.scale.y);
    this.sprite.scale.set(body.scale.x * grow, body.scale.y * grow);
    this.sprite.alpha = out.left;
  }

  /** Style `name` as it stands `frame` frames into its aura. */
  private styleAt(name: string | undefined, how: Grown, frame: number): AuraStyle | undefined {
    const style = name ? STYLES[name] : undefined;
    if (!style) return undefined;
    if (how.whole) return wholeStyle(style, typeof how.whole === "number" ? how.whole : 1);
    return how.grow ? grownStyle(style, how.grow, frame) : resized(style, how.size ?? 0);
  }

  /** The aura of `style` round drawings `frames` of `def` in phase `phase`, worked out once and kept: its key. */
  private work(def: EntityDef, name: string, style: AuraStyle, frames: string[], phase: number): string {
    const key = `${def.name}/${name}/${sizeOf(style)}/${frames.join(",")}/${phase}`;
    if (this.pictures.has(key)) return key;
    const cuts = frames.map((id) => def.drawing.cuts[id]).filter((c) => c);
    const { px, anchor } = auraOfAll(cuts.map((cut) => ({ drawn: shapeOf(def.drawing.sheet, cut, style), w: cut.w, h: cut.h, anchor: cut.anchor })), style, phase);
    const pic = picture(px.filter((p) => !p.over));
    this.pictures.set(key, pic && { ...pic, anchor, over: px.filter((p) => p.over) });
    return key;
  }

  /**
   * Work out, a piece at a time while the game idles, every picture a growing
   * or whole aura of `def`'s states will show (`StateDef.auraGrow`,
   * `auraWhole`): a ball's take tens of ms each, too long for the frame they
   * first show in (owner's combo break).
   */
  warm(def: EntityDef): void {
    if (typeof document === "undefined") return;
    const due: (() => void)[] = [];
    for (const st of Object.values(def.states?.states ?? {})) {
      if (!st.aura || !(st.auraGrow || st.auraWhole)) continue;
      const how = grownBy(st);
      const frames = [...new Set(def.animations[st.anim]?.steps.map((s) => s.frame) ?? [])];
      const last = (st.auraGrow?.frames ?? 0) + (STYLES[st.aura]?.phases ?? 1) * (STYLES[st.aura]?.every ?? 1);
      for (let f = 0; f <= last; f++) {
        const style = this.styleAt(st.aura, how, f)!;
        if (style) due.push(() => void this.work(def, st.aura!, style, frames, auraPhase(style, f)));
      }
    }
    const next = () => {
      const job = due.shift();
      if (!job) return;
      job();
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }

  /** What of the aura lies on him (the spikes on him), over `body`, free to reach past him. */
  private showOver(pic: { anchor: [number, number]; over: AuraPx[] } | null | undefined, key: string, def: EntityDef, shown: string | undefined, body: Sprite): void {
    const cut = shown ? def.drawing.cuts[shown] : undefined;
    if (!pic || pic.over.length === 0 || !cut || !shown) return void (this.over.visible = false);
    const k = `${key}/${shown}`;
    if (!this.overs.has(k)) {
      this.overs.set(k, picture(pic.over));
    }
    const o = this.overs.get(k);
    if (!o) return void (this.over.visible = false);
    this.over.texture = o.tex;
    this.over.anchor.set((pic.anchor[0] - o.left) / o.tex.width, (pic.anchor[1] - o.top) / o.tex.height);
    this.over.position.copyFrom(body.position);
    this.over.scale.copyFrom(body.scale);
    this.over.visible = true;
  }

  /** The flash over `body`, showing drawing `shown` of `def`: all of his px white, as its alpha says now. */
  private showFlash(style: AuraStyle | undefined, def: EntityDef, shown: string | undefined, body: Sprite): void {
    const alpha = flashAlpha(style?.flash, this.frame);
    const cut = shown ? def.drawing.cuts[shown] : undefined;
    if (alpha <= 0 || !cut || !shown || !body.visible) return void (this.flash.visible = false);
    const key = `${def.name}/${shown}/all`;
    if (!this.bands.has(key)) this.bands.set(key, lit(def, cut, style!, null, 0, 0, cut.h));
    this.flash.texture = this.bands.get(key)!;
    this.flash.pivot.set(cut.anchor[0], cut.anchor[1]);
    this.flash.position.copyFrom(body.position);
    this.flash.scale.copyFrom(body.scale);
    this.flash.alpha = alpha;
    this.flash.visible = true;
  }

  /** The sweep over `body`, showing drawing `shown` of `def`: the rows of it it covers, white, laid where they are on him. */
  private showSweep(style: AuraStyle | undefined, def: EntityDef, shown: string | undefined, body: Sprite): void {
    const sweep = sweepOf(style?.sweep);
    const cut = shown ? def.drawing.cuts[shown] : undefined;
    if (!sweep || !cut || !shown || !body.visible) return void (this.shine.visible = false);
    const [top, bottom] = sweepReach(sweep, this.frame, cut.h);
    if (bottom <= top) return void (this.shine.visible = false);
    const key = `${def.name}/${shown}/${this.frame % Math.max(1, sweep.every)}`;
    if (!this.bands.has(key)) this.bands.set(key, lit(def, cut, style!, sweep, this.frame, top, bottom));
    this.shine.texture = this.bands.get(key)!;
    // its rows, where they are on him: his pivot, moved up by the rows above them
    this.shine.pivot.set(cut.anchor[0], cut.anchor[1] - top);
    this.shine.position.copyFrom(body.position);
    this.shine.scale.copyFrom(body.scale);
    this.shine.alpha = sweep.alpha;
    this.shine.visible = true;
  }
}

/** Rows `top` to `bottom` of a drawing of `def`, white where the sweep lights his px (`shapeOf`: not the shadow under his feet) — all of them with no sweep — clear elsewhere. */
function lit(def: EntityDef, cut: { x: number; y: number; w: number; h: number }, style: AuraStyle, sweep: Sweep | null, frame: number, top: number, bottom: number): Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [cut.w, bottom - top];
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(cut.w, bottom - top);
  const his = shapeOf(def.drawing.sheet, cut, style);
  for (let y = top; y < bottom; y++) for (let x = 0; x < cut.w; x++) if (his(x, y) && (!sweep || sweepLights(sweep, frame, cut.h, x, y))) img.data.set([255, 255, 255, 255], ((y - top) * cut.w + x) * 4);
  ctx.putImageData(img, 0, 0);
  const tex = Texture.from(canvas);
  tex.source.scaleMode = "nearest";
  return tex;
}

/** The aura's px as a picture, and where its top left is from theirs. */
function picture(px: AuraPx[]): { tex: Texture; left: number; top: number } | null {
  if (px.length === 0) return null;
  const [left, top, right, bottom] = boundsOf(px);
  const canvas = document.createElement("canvas");
  canvas.width = right - left;
  canvas.height = bottom - top;
  const ctx = canvas.getContext("2d")!;
  for (const p of px) {
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - left, p.y - top, 1, 1);
  }
  const tex = Texture.from(canvas);
  tex.source.scaleMode = "nearest";
  return { tex, left, top };
}
