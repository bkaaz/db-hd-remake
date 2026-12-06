import { Container, Graphics } from "pixi.js";
import type { ScreenCue } from "../screen";
import { gatherAt, GATHER_FRAMES, type Mark, shockAt, shockLast, type ShockLook, whiteAt } from "./shock";
import file from "../../data/fx/combo-break.json";

/** The look, as the FX lab saves it. */
const LOOK: ShockLook = file;

/**
 * The combo break's look on screen (`shock.ts`): the curl and the blast, each
 * where it began — he may be thrown or fall while it plays out. Light is added,
 * dark is drawn over, so each tone has its own layer.
 */
export class ShockView {
  readonly view = new Container();
  private readonly light = new Graphics();
  private readonly dark = new Graphics();
  private gathering: { x: number; y: number; floor: number | null; frame: number } | null = null;
  private blast: { x: number; y: number; reach: number; frame: number } | null = null;
  /** The arena whitened as it goes off and given back, for the screen (`takeCues`). */
  private readonly cues: ScreenCue[] = [];

  constructor() {
    this.light.blendMode = "add";
    this.view.addChild(this.dark, this.light);
  }

  /** He curls up with his middle at world x, y; `floor` world px below it, or null in the air. */
  gather(x: number, y: number, floor: number | null): void {
    this.gathering = { x, y, floor, frame: 0 };
  }

  /** The blast goes off at world x, y, out to `reach` world px. */
  burst(x: number, y: number, reach: number): void {
    this.gathering = null;
    this.blast = { x, y, reach, frame: 0 };
    this.cue(0);
  }

  /** One frame of the game on, a hit pause's too: the blast lands with one, and frozen it read as nothing but the flash. */
  step(): void {
    const look = LOOK;
    if (this.gathering && ++this.gathering.frame >= GATHER_FRAMES) this.gathering = null;
    if (!this.blast) return;
    this.cue(++this.blast.frame);
    if (this.blast.frame >= shockLast(look)) this.blast = null;
  }

  private cue(frame: number): void {
    const c = whiteAt(LOOK, frame);
    if (c) this.cues.push(c);
  }

  takeCues(): ScreenCue[] {
    return this.cues.splice(0);
  }

  /** Drawn at `k` world px to the sprite px. */
  draw(k: number): void {
    this.light.clear();
    this.dark.clear();
    const look = LOOK;
    const g = this.gathering;
    if (g) this.marks(gatherAt(look, g.frame, g.floor === null ? null : g.floor / k), g.x, g.y, k);
    const b = this.blast;
    if (b) this.marks(shockAt(look, b.frame, b.reach / k), b.x, b.y, k);
  }

  private marks(marks: Mark[], x: number, y: number, k: number): void {
    const look = LOOK;
    for (const m of marks) {
      const g = m.tone === "light" ? this.light : this.dark;
      const color = m.tone === "light" ? look.colours.light : look.colours.dark;
      if (m.shape === "disc") g.circle(x, y, m.radius * k).fill({ color, alpha: m.alpha });
      else if (m.shape === "ring") g.circle(x, y, m.radius * k).stroke({ width: m.width * k, color, alpha: m.alpha });
      else g.moveTo(x + m.from[0] * k, y + m.from[1] * k).lineTo(x + m.to[0] * k, y + m.to[1] * k).stroke({ width: m.width * k, color, alpha: m.alpha });
    }
  }
}
