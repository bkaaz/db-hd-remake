/**
 * The combo break as the lab's effect (`src/fx/shock.ts`): the white ball,
 * light added, fitted round fighter 1's drawing and grown as the game grows
 * it (`combat/burst.ts`), and him whitened — his drawing laid over in white,
 * as far as the frame says, which is what the game's filter does to his
 * colours. Held as long as his charge holds it in the game, then shrinking.
 * Moved, it goes off where it is put, the size it would be on him.
 */

import { blastCircle } from "../../../src/combat/burst";
import template from "../../../data/template/states.json";
import { ballAt, shrinkLast, type ShockLook, whiteness } from "../../../src/fx/shock";
import type { Group, Look } from "./controls";
import type { Effect } from "./effect";
import { FLOOR, type Body } from "./scene";

const GROUPS: Group[] = [
  { title: "ball", controls: [{ path: "ball.grow", label: "grows past him (its reach)", min: 0, max: 80 }, { path: "ball.frames", label: "frames to its reach", min: 1, max: 40 }, { path: "ball.alpha", label: "brightness", min: 0, max: 1, step: 0.05 }, { path: "ball.flicker", label: "flicker px", min: 0, max: 6, step: 0.5 }, { path: "ball.shrink", label: "frames shrinking", min: 1, max: 30 }, { path: "colour", label: "colour", colour: true }] },
  { title: "him, white", controls: [{ path: "body.frames", label: "frames back to his colours", min: 0, max: 40 }, { path: "body.alpha", label: "how white", min: 0, max: 1, step: 0.05 }] },
];

const shock = (look: Look) => look as unknown as ShockLook;
/** Frames he holds the ball on his feet: the template's states that hold it, each as long as its `frames:` way out says. */
const HELD = Object.values(template.states as Record<string, { burstBall?: boolean; airborne?: boolean; transitions?: { when: unknown }[] }>)
  .filter((s) => s.burstBall && !s.airborne)
  .reduce((sum, s) => sum + Number(/^frames:(\d+)$/.exec(String(s.transitions?.find((t) => /^frames:/.test(String(t.when)))?.when))?.[1] ?? 0), 0);
/** His drawing's size and feet, as the game's `blastCircle` takes it. */
const drawing = (body: Body) => ({ w: body.shape.width, h: body.shape.height, anchor: body.anchor });

export const BREAK: Effect = {
  name: "combo-break",
  label: "Combo break",
  groups: GROUPS,
  length: (look) => HELD + shrinkLast(shock(look)) + 20,
  // him whitened, over his drawing
  draw(ctx, zoom, look, frame, _at, _facing, body) {
    const w = whiteness(shock(look), frame);
    if (!body || w <= 0) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = w;
    ctx.scale(zoom, zoom);
    ctx.translate(body.x, FLOOR);
    ctx.scale(body.facing, 1);
    ctx.drawImage(body.shape, -body.anchor[0], -body.anchor[1]);
    ctx.restore();
  },
  // the ball behind him, as the game draws it
  drawUnder(ctx, zoom, look, frame, [x, y], _facing, body) {
    if (!body) return;
    const l = shock(look);
    const c = blastCircle(drawing(body), l.ball.grow);
    const ball = ballAt(l, frame, c.start, c.reach, HELD);
    if (!ball) return;
    ctx.save();
    // added light, as the game's layer is ("add")
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = ball.alpha;
    ctx.fillStyle = l.colour;
    ctx.beginPath();
    ctx.arc(x * zoom, y * zoom, ball.radius * zoom, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  },
  // centred on his drawing, as the game puts it
  start(x, floor, facing, body) {
    if (!body) return [x, floor - 50];
    const c = blastCircle(drawing(body), 0);
    return [x + facing * c.dx, floor + c.dy];
  },
};
