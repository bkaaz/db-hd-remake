import { ColorMatrixFilter, Graphics, type Sprite } from "pixi.js";
import { ballAt, whiteness } from "./shock";
import { SHOCK_LOOK as LOOK } from "./shockLook";

/**
 * The combo break's look on screen (`shock.ts`): the ball, added light behind
 * him, where the blast went off, held while he is in a state that holds it
 * (`StateDef.burstBall`) and going once he is not; and him whitened, by
 * a filter on his own sprite, so his outline is what goes white.
 */
export class ShockView {
  readonly ball = new Graphics();
  private readonly white = new ColorMatrixFilter();
  private blast: { x: number; y: number; start: number; reach: number; held: number; frame: number; released: number | null } | null = null;

  constructor() {
    this.ball.blendMode = "add";
  }

  /** The blast goes off at world x, y, from `start` out to `reach` world px; he holds his charge `held` frames. */
  burst(x: number, y: number, start: number, reach: number, held: number): void {
    this.blast = { x, y, start, reach, held, frame: 0, released: null };
  }

  /** One frame of the game on, a hit pause's too (frozen, it read as nothing but a flash), `held` while he is in a state holding the ball. */
  step(held: boolean): void {
    const b = this.blast;
    if (!b) return;
    b.frame++;
    if (!held) b.released ??= b.frame;
    // over once he is back to his colours and the ball is gone
    if (b.frame >= b.held && !ballAt(LOOK, b.frame, b.start, b.reach, b.released)) this.blast = null;
  }

  /** The ball drawn, and `sprite` whitened as far as the frame says. */
  draw(sprite: Sprite): void {
    this.ball.clear();
    const b = this.blast;
    const ball = b && ballAt(LOOK, b.frame, b.start, b.reach, b.released);
    if (b && ball) this.ball.circle(b.x, b.y, ball.radius).fill({ color: LOOK.colour, alpha: ball.alpha });
    const w = b ? whiteness(LOOK, b.frame, b.held) : 0;
    if (w > 0) {
      // each colour moved `w` of the way to white, its alpha kept
      this.white.matrix = [1 - w, 0, 0, 0, w, 0, 1 - w, 0, 0, w, 0, 0, 1 - w, 0, w, 0, 0, 0, 1, 0];
      sprite.filters = [this.white];
    } else if (sprite.filters) sprite.filters = null;
  }
}
