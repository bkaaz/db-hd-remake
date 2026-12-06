/**
 * The combo break as the lab's effect (`src/fx/shock.ts`): the white ball,
 * light added, fitted round fighter 1's drawing and grown as the game grows
 * it (`combat/burst.ts`), and him whitened — his drawing laid over in white,
 * as far as the frame says, which is what the game's filter does to his
 * colours. Held a while once grown, then spreading out and fading — sooner
 * if his charge ends first, as in the game.
 * Moved, it goes off where it is put, the size it would be on him.
 */

import { ballHeldFor, blastCircle } from "../../../src/combat/burst";
import template from "../../../data/template/states.json";
import { ballAt, ballLast, shaded, type ShockLook, whiteness } from "../../../src/fx/shock";
import type { StateDef } from "../../../src/entity/states";
import type { Group, Look } from "./controls";
import type { Effect } from "./effect";
import { FLOOR, type Body } from "./scene";

const GROUPS: Group[] = [
  { title: "ball", controls: [{ path: "ball.grow", label: "grows past him (its reach)", min: 0, max: 80 }, { path: "ball.frames", label: "frames to its reach", min: 1, max: 40 }, { path: "ball.alpha", label: "middle brightness (0: rim only)", min: 0, max: 1, step: 0.05 }, { path: "ball.flicker", label: "flicker px", min: 0, max: 6, step: 0.5 }, { path: "ball.hold", label: "frames held grown", min: 0, max: 40 }, { path: "ball.spread", label: "spreads out px", min: 0, max: 60 }, { path: "ball.fade", label: "frames fading", min: 1, max: 40 }, { path: "colour", label: "colour", colour: true }] },
  { title: "rim", controls: [{ path: "rim.width", label: "px wide", min: 0, max: 8, step: 0.5 }, { path: "rim.alpha", label: "brightness", min: 0, max: 1, step: 0.05 }, { path: "rim.shade", label: "darker − / lighter +", min: -1, max: 1, step: 0.05 }] },
  { title: "him, white", controls: [{ path: "body.alpha", label: "how white at first (gone by his charge's end)", min: 0, max: 1, step: 0.05 }] },
];

const shock = (look: Look) => look as unknown as ShockLook;
/** Frames he holds the ball on his feet, from the blast: the template's, as the game counts them. */
const HELD = ballHeldFor(template.states as unknown as Record<string, StateDef>, "burst_blast");
/** His drawing's size and feet, as the game's `blastCircle` takes it. */
const drawing = (body: Body) => ({ w: body.shape.width, h: body.shape.height, anchor: body.anchor });

export const BREAK: Effect = {
  name: "combo-break",
  label: "Combo break",
  groups: GROUPS,
  length: (look) => Math.max(HELD, ballLast(shock(look))) + 20,
  // him whitened, over his drawing
  draw(ctx, zoom, look, frame, _at, _facing, body) {
    const w = whiteness(shock(look), frame, HELD);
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
    ctx.globalAlpha = l.ball.alpha * ball.shown;
    ctx.fillStyle = l.colour;
    ctx.beginPath();
    ctx.arc(x * zoom, y * zoom, ball.radius * zoom, 0, 2 * Math.PI);
    ctx.fill();
    // its rim drawn as it is, inside its edge: added light cannot darken
    if (l.rim.width > 0) {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = l.rim.alpha * ball.shown;
      ctx.strokeStyle = shaded(l.colour, l.rim.shade);
      ctx.lineWidth = l.rim.width * zoom;
      ctx.beginPath();
      ctx.arc(x * zoom, y * zoom, Math.max(0, ball.radius - l.rim.width / 2) * zoom, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  },
  // centred on his drawing, as the game puts it
  start(x, floor, facing, body) {
    if (!body) return [x, floor - 50];
    const c = blastCircle(drawing(body), 0);
    return [x + facing * c.dx, floor + c.dy];
  },
};
