/**
 * The combo break as the lab's effect (`src/fx/shock.ts`): the white ball,
 * light added, fitted round fighter 1's drawing and grown as the game grows
 * it (`combat/burst.ts`), and him whitened — his drawing laid over in white,
 * as far as the frame says, which is what the game's filter does to his
 * colours. Held a while once grown, then spreading out and fading — sooner
 * if his charge ends first, as in the game.
 * Moved, it goes off where it is put, the size it would be on him.
 */

import { ballHeldFor, blastAhead, blastCircle } from "../../../src/combat/burst";
import template from "../../../data/template/states.json";
import { ballAt, ballLast, ballPixels, holeAt, rimAt, ringFrames, ringPixels, type ShockLook, whiteness } from "../../../src/fx/shock";
import type { StateDef } from "../../../src/entity/states";
import type { Group, Look } from "./controls";
import type { Effect } from "./effect";
import { FLOOR } from "./scene";
import { cue, LIT, tick } from "../../../src/screen";
import { copiedAt, copiedFrames } from "../../../src/fx/copiedLook";

const GROUPS: Group[] = [
  { title: "ball", controls: [{ path: "ball.grow", label: "grows past him (its reach)", min: 0, max: 80 }, { path: "ball.from", label: "starts at × his size", min: 0, max: 1, step: 0.05 }, { path: "ball.alpha", label: "middle brightness (0: rim only)", min: 0, max: 1, step: 0.05 }, { path: "ball.flicker", label: "flicker px", min: 0, max: 6, step: 0.5 }, { path: "ball.hole", label: "hole opens after frames (0: none)", min: 0, max: 30 }, { path: "ball.hold", label: "frames held grown", min: 0, max: 40 }, { path: "ball.spread", label: "spreads out px", min: 0, max: 60 }, { path: "ball.fade", label: "frames fading", min: 1, max: 40 }, { path: "colour", label: "colour", colour: true }, { path: "ball.blend", label: "middle", options: ["", "add"] }, { path: "dim", label: "arena dimmed", toggle: true }] },
  { title: "pixel", controls: [{ path: "pixel.step", label: "px: size every n frames (0: smooth)", min: 0, max: 6 }, { path: "pixel.dither", label: "fade by dropping px", toggle: true }] },
  { title: "echo", controls: [{ path: "echo.count", label: "more rings", min: 0, max: 5 }, { path: "echo.apart", label: "frames apart", min: 1, max: 12 }] },
  { title: "rim", controls: [{ path: "rim.width", label: "px wide", min: 0, max: 6 }, { path: "rim.alpha", label: "brightness", min: 0, max: 1, step: 0.05 }, { path: "rim.shade", label: "darker − / lighter +", min: -1, max: 1, step: 0.05 }] },
  { title: "him, white", controls: [{ path: "body.alpha", label: "how white at first (gone by his charge's end)", min: 0, max: 1, step: 0.05 }] },
];

const shock = (look: Look) => look as unknown as ShockLook;
/** Frames he holds the ball on his feet, from the blast: the template's, as the game counts them. */
const STATES = template.states as unknown as Record<string, StateDef>;
const HELD = ballHeldFor(STATES, "burst_blast");
/** Frames he curls up before the blast: the ring grows over them, so it is round him as it lands; frame 0 here is his curl. */
const CURL = blastAhead(STATES, "burst")?.after ?? 0;
/** Gone at once its blast does: what the game does from his curl on (`ShockView.gather`). */
const RELEASED = CURL + HELD;
/** The look with its growth as long as his curl, as the game plays it. */
const curled = (l: ShockLook): ShockLook => ({ ...l, ball: { ...l.ball, frames: Math.max(1, CURL) } });

export const BREAK: Effect = {
  name: "combo-break",
  label: "Combo break",
  groups: GROUPS,
  length: (look) => Math.max(RELEASED, ballLast(curled(shock(look))) + (shock(look).echo?.count ?? 0) * (shock(look).echo?.apart ?? 0)) + 20,
  // him whitened, over his drawing
  draw(ctx, zoom, look, frame, _at, _facing, body) {
    // white from the blast on, not in the curl
    const w = whiteness(shock(look), frame - CURL, HELD);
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
    if (!body?.round) return;
    const l = curled(shock(look));
    // another fighter's effect, copied, as the game shows it
    const copied = copiedFrames(l);
    const shownCopy = copied && copiedAt(copied, frame - CURL);
    for (const p of shownCopy?.px ?? []) {
      ctx.fillStyle = `#${p.colour.toString(16).padStart(6, "0")}`;
      ctx.fillRect((Math.round(x) + p.x) * zoom, (Math.round(y) + p.y) * zoom, zoom, zoom);
    }
    const c = blastCircle(body.round, l.ball.grow);
    const ball = ballAt(l, frame, c.start, c.reach, RELEASED);
    if (!ball) return;
    ctx.save();
    // the middle inside the ring, in its own colour or added as light, as the game draws it
    ctx.globalCompositeOperation = l.ball.blend === "add" ? "lighter" : "source-over";
    ctx.globalAlpha = l.ball.alpha * ball.shown;
    ctx.fillStyle = l.colour;
    if ((l.pixel?.step ?? 0) > 0) {
      // whole px of his drawing, its colour as it is, as the game draws it
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = l.ball.alpha;
      ctx.fillStyle = l.colour;
      for (const [px, py] of ballPixels(l, frame, c.start, c.reach, RELEASED)) ctx.fillRect((Math.round(x) + px) * zoom, (Math.round(y) + py) * zoom, zoom, zoom);
      ctx.restore();
      return;
    }
    const outer = Math.max(0, ball.radius - rimAt(l, ball.shown).width);
    const hole = Math.min(outer, holeAt(l, frame, c.start, c.reach, RELEASED));
    ctx.beginPath();
    ctx.arc(x * zoom, y * zoom, outer * zoom, 0, 2 * Math.PI);
    // the hole in its middle, the arena seen through it
    if (hole > 0) ctx.arc(x * zoom, y * zoom, hole * zoom, 0, 2 * Math.PI, true);
    ctx.fill("evenodd");
    // its rim in whole px, then each echo
    ctx.globalCompositeOperation = "source-over";
    for (const f of ringFrames(l, frame)) {
      const ring = f === frame ? ball : ballAt(l, f, c.start, c.reach, RELEASED - (frame - f));
      const rim = ring && rimAt(l, ring.shown);
      if (!ring || !rim || rim.width <= 0) continue;
      ctx.globalAlpha = l.rim.alpha * ring.shown;
      ctx.fillStyle = rim.colour;
      for (const [px, py] of ringPixels(ring.radius, rim.width)) ctx.fillRect((Math.round(x) + px) * zoom, (Math.round(y) + py) * zoom, zoom, zoom);
    }
    ctx.restore();
  },
  // centred on his drawing, as the game puts it
  // dimmed as it goes off, lit as his charge ends: the game's screen, stepped here frame by frame
  dark(look, frame) {
    if (!shock(look).dim) return 0;
    let screen = LIT;
    for (let f = 0; f <= frame; f++) {
      if (f === CURL) screen = cue(screen, "dim");
      if (f === RELEASED) screen = cue(screen, "bright");
      screen = tick(screen);
    }
    return 1 - screen.level / 16;
  },
  start(x, floor, facing, body) {
    if (!body?.round) return [x, floor - 50];
    return [x + facing * body.round.dx, floor + body.round.dy];
  },
};
