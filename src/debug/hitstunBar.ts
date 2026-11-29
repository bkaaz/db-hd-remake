import { Graphics, type Container } from "pixi.js";
import type { DebugFrame } from "../ui/debug";
import { HitstunLeft } from "./hitstunLeft";

/** Over his head: a body is ~78 sprite px tall, the bar a little above it. */
const ABOVE = 92;
const WIDTH = 40;
const HEIGHT = 3;
const BACK = 0x202020;
const FILL = 0xf0d040;

/**
 * The hitstun bar: over each fighter still reeling, emptying as his hitstun
 * runs out (`HitstunLeft`). The debug scene's alone, behind its
 * switch — it is an instrument, not a part of the fight.
 */
export class HitstunBar {
  private readonly g = new Graphics();
  private readonly left = [new HitstunLeft(), new HitstunLeft()];

  constructor(
    private readonly world: Container,
    private readonly scale: number,
  ) {
    world.addChild(this.g);
  }

  /** One frame. Followed with the switch off too, so it opens right on a blow already landed. */
  draw(frame: DebugFrame, shown: boolean): void {
    this.g.clear();
    // over the fighters and what they put out this frame
    this.world.addChild(this.g);
    [frame.player, frame.opponent].forEach((body, i) => {
      if (!body) return;
      const left = this.left[i].follow(body.stun);
      if (!shown || left <= 0) return;
      const w = WIDTH * this.scale;
      const x = body.x - w / 2;
      const y = body.y - ABOVE * this.scale;
      this.g.rect(x, y, w, HEIGHT * this.scale).fill(BACK);
      this.g.rect(x, y, w * left, HEIGHT * this.scale).fill(FILL);
    });
  }

  destroy(): void {
    this.g.destroy();
  }
}
