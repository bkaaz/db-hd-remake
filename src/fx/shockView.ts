import { ColorMatrixFilter, Container, Graphics, type Sprite } from "pixi.js";
import { ballAt, rimAt, ringPixels, whiteness } from "./shock";
import { copiedAt, copiedFrames } from "./copiedLook";
import { SHOCK_LOOK as LOOK } from "./shockLook";

/**
 * The combo break's look on screen (`shock.ts`): the ball, added light behind
 * him, where the blast went off, held while he is in a state that holds it
 * (`StateDef.burstBall`) and going once he is not; and him whitened, by
 * a filter on his own sprite, so his outline is what goes white.
 */
export class ShockView {
  /** Behind him: the ball's middle and its rim over it, both in their own colours — added light washed the aura's yellow out on a pale arena. */
  readonly view = new Container();
  /** Another fighter's effect, copied (`copiedLook.ts`). */
  private readonly copy = new Graphics();
  private readonly ball = new Graphics();
  private readonly rim = new Graphics();
  private readonly white = new ColorMatrixFilter();
  private blast: { x: number; y: number; start: number; reach: number; k: number; held: number; frame: number; released: number | null } | null = null;

  constructor() {
    this.view.addChild(this.ball, this.rim, this.copy);
    copiedFrames(LOOK);
  }

  /** The blast goes off at world x, y, from `start` out to `reach` world px, `k` of them a px of his drawing; he holds his charge `held` frames. */
  burst(x: number, y: number, start: number, reach: number, k: number, held: number): void {
    this.blast = { x, y, start, reach, k, held, frame: 0, released: null };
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
    this.rim.clear();
    this.copy.clear();
    const b = this.blast;
    const ball = b && ballAt(LOOK, b.frame, b.start, b.reach, b.released);
    if (b && ball) {
      // inside the ring, in what is left of his aura's colour (owner, 2026-12-06)
      if (LOOK.ball.alpha > 0) this.ball.circle(b.x, b.y, Math.max(0, ball.radius - rimAt(LOOK, ball.shown).width * b.k)).fill({ color: LOOK.colour, alpha: LOOK.ball.alpha * ball.shown });
      // whole px of his drawing, inside the ball's edge, so the reach stays the ball's
      const rim = rimAt(LOOK, ball.shown);
      if (rim.width > 0) {
        for (const [x, y] of ringPixels(ball.radius / b.k, rim.width)) this.rim.rect(b.x + x * b.k, b.y + y * b.k, b.k, b.k);
        this.rim.fill({ color: rim.colour, alpha: LOOK.rim.alpha * ball.shown });
      }
    }
    const copied = b && copiedFrames(LOOK);
    const shown = b && copied && copiedAt(copied, b.frame);
    if (b && shown) for (const p of shown.px) this.copy.rect(b.x + p.x * b.k, b.y + p.y * b.k, b.k, b.k).fill(p.colour);
    const w = b ? whiteness(LOOK, b.frame, b.held) : 0;
    if (w > 0) {
      // each colour moved `w` of the way to white, its alpha kept
      this.white.matrix = [1 - w, 0, 0, 0, w, 0, 1 - w, 0, 0, w, 0, 0, 1 - w, 0, w, 0, 0, 0, 1, 0];
      sprite.filters = [this.white];
    } else if (sprite.filters) sprite.filters = null;
  }
}
