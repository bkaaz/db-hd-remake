import { ColorMatrixFilter, Graphics, type Sprite } from "pixi.js";
import { ballAt, shockLast, whiteness } from "./shock";
import { SHOCK_LOOK as LOOK } from "./shockLook";

/**
 * The combo break's look on screen (`shock.ts`): the ball, added light, where
 * the blast went off — he may be thrown or fall while it plays out — and him
 * whitened, by a filter on his own sprite, so his outline is what goes white.
 */
export class ShockView {
  readonly ball = new Graphics();
  private readonly white = new ColorMatrixFilter();
  private blast: { x: number; y: number; start: number; reach: number; frame: number } | null = null;

  constructor() {
    this.ball.blendMode = "add";
  }

  /** The blast goes off at world x, y, from `start` out to `reach` world px. */
  burst(x: number, y: number, start: number, reach: number): void {
    this.blast = { x, y, start, reach, frame: 0 };
  }

  /** One frame of the game on, a hit pause's too: the blast lands with one, and frozen it read as nothing but a flash. */
  step(): void {
    if (this.blast && ++this.blast.frame >= shockLast(LOOK)) this.blast = null;
  }

  /** The ball drawn, and `sprite` whitened as far as the frame says. */
  draw(sprite: Sprite): void {
    this.ball.clear();
    const b = this.blast;
    const ball = b && ballAt(LOOK, b.frame, b.start, b.reach);
    if (b && ball) this.ball.circle(b.x, b.y, ball.radius).fill({ color: LOOK.colour, alpha: ball.alpha });
    const w = b ? whiteness(LOOK, b.frame) : 0;
    if (w > 0) {
      // each colour moved `w` of the way to white, its alpha kept
      this.white.matrix = [1 - w, 0, 0, 0, w, 0, 1 - w, 0, 0, w, 0, 0, 1 - w, 0, w, 0, 0, 0, 1, 0];
      sprite.filters = [this.white];
    } else if (sprite.filters) sprite.filters = null;
  }
}
