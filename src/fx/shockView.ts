import { ColorMatrixFilter, Container, Graphics, type Sprite } from "pixi.js";
import type { ScreenCue } from "../screen";
import { ballAt, ballPixels, holeAt, rimAt, ringFrames, ringPixels, whiteness } from "./shock";
import { ringPiecesPx } from "./shockPieces";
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
  /** The arena dimmed as it goes off and lit as he leaves his charge (`ShockLook.dim`), for the screen (`takeCues`). */
  private readonly cues: ScreenCue[] = [];
  private blast: { x: number; y: number; start: number; reach: number; k: number; held: number; frame: number; released: number | null; look: typeof LOOK } | null = null;

  constructor() {
    this.view.addChild(this.ball, this.rim, this.copy);
    copiedFrames(LOOK);
  }

  /** The blast goes off at world x, y, from `start` out to `reach` world px, `k` of them a px of his drawing; he holds his charge `held` frames. */
  burst(x: number, y: number, start: number, reach: number, k: number, held: number): void {
    // its ring's pieces rolled afresh each time it goes off (owner, 2026-12-07)
    const look = LOOK.pieces ? { ...LOOK, pieces: { ...LOOK.pieces, seed: Math.floor(Math.random() * 1e6) } } : LOOK;
    this.blast = { x, y, start, reach, k, held, frame: 0, released: null, look };
    if (LOOK.dim) this.cues.push("dim");
  }

  /** One of his own frames on — none in a hit pause, so it keeps with his animation — `held` while he is in a state holding the ball. */
  step(held: boolean): void {
    const b = this.blast;
    if (!b) return;
    b.frame++;
    if (!held && b.released === null) {
      b.released = b.frame;
      if (LOOK.dim) this.cues.push("bright");
    }
    // over once he is back to his colours and the last ring is gone, its echoes too
    const lag = (LOOK.echo?.count ?? 0) * (LOOK.echo?.apart ?? 0);
    const released = b.released === null ? null : b.released - lag;
    if (b.frame >= b.held && b.frame >= lag && !ballAt(LOOK, b.frame - lag, b.start, b.reach, released)) {
      // never left dim: lit as it ends if he has not let go yet
      if (b.released === null && LOOK.dim) this.cues.push("bright");
      this.blast = null;
    }
  }

  takeCues(): ScreenCue[] {
    return this.cues.splice(0);
  }

  /** The ball drawn, and `sprite` whitened as far as the frame says. */
  draw(sprite: Sprite): void {
    this.ball.clear();
    this.rim.clear();
    this.copy.clear();
    const b = this.blast;
    const ball = b && ballAt(LOOK, b.frame, b.start, b.reach, b.released);
    if (b && ball) {
      // inside the ring, in what is left of his aura's colour (owner, 2026-12-06), or added as light
      this.ball.blendMode = LOOK.ball.blend === "add" ? "add" : "normal";
      const outer = Math.max(0, ball.radius - rimAt(LOOK, ball.shown).width * b.k);
      // the hole growing in its middle, the arena seen through it
      const hole = holeAt(LOOK, b.frame, b.start, b.reach, b.released);
      if ((LOOK.pixel?.step ?? 0) > 0 && LOOK.ball.alpha > 0) {
        // whole px of his drawing, its colour as it is
        this.ball.blendMode = "normal";
        for (const [x, y] of ballPixels(b.look, b.frame, b.start / b.k, b.reach / b.k, b.released)) this.ball.rect(b.x + x * b.k, b.y + y * b.k, b.k, b.k);
        this.ball.fill({ color: LOOK.colour, alpha: LOOK.ball.alpha });
      } else if (LOOK.ball.alpha > 0 && hole < outer) {
        this.ball.circle(b.x, b.y, outer).fill({ color: LOOK.colour, alpha: LOOK.ball.alpha * ball.shown });
        if (hole > 0) this.ball.circle(b.x, b.y, hole).cut();
      }
      // whole px of his drawing, inside the ball's edge, so the reach stays the ball's; then each echo
      for (const f of ringFrames(LOOK, b.frame)) {
        const ring = f === b.frame ? ball : ballAt(LOOK, f, b.start, b.reach, b.released === null ? null : b.released - (b.frame - f));
        const rim = ring && rimAt(LOOK, ring.shown);
        if (!ring || !rim || rim.width <= 0) continue;
        for (const [x, y] of ringPiecesPx(b.look, ring.radius / b.k, rim.width, ringPixels)) this.rim.rect(b.x + x * b.k, b.y + y * b.k, b.k, b.k);
        this.rim.fill({ color: rim.colour, alpha: LOOK.rim.alpha * ring.shown });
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
