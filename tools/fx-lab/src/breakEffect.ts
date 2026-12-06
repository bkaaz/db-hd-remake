/**
 * The combo break as the lab's effect: the curl, then the blast, each frame's
 * marks (`src/fx/shock.ts`) drawn as the game draws them (`fx/shockView.ts`)
 * — light added, dark over — out to the blast's own reach.
 */

import template from "../../../data/template/states.json";
import { BLAST_MIDDLE } from "../../../src/combat/burst";
import { gatherAt, GATHER_FRAMES, type Mark, shockAt, shockLast, type ShockLook } from "../../../src/fx/shock";
import type { Group, Look } from "./controls";
import type { Effect } from "./effect";

/** The blast's reach, the template's: what is drawn is what hits. */
const REACH = template.states.burst_blast.blast.reach;

const GROUPS: Group[] = [
  { title: "curl: flash", controls: [{ path: "flash.frames", label: "frames", min: 0, max: 8 }, { path: "flash.radius", label: "size", min: 0, max: 30 }, { path: "flash.alpha", label: "brightness", min: 0, max: 1, step: 0.05 }] },
  {
    title: "curl: rays",
    controls: [
      { path: "rays.count", label: "how many", min: 0, max: 20 },
      { path: "rays.frames", label: "frames", min: 0, max: 8 },
      { path: "rays.spread", label: "spread", min: 0, max: 120, step: 2 },
      { path: "rays.rise", label: "height", min: 0, max: 60 },
      { path: "rays.speed", label: "growth", min: 0, max: 40 },
      { path: "rays.width", label: "width", min: 1, max: 6, step: 0.5 },
    ],
  },
  { title: "curl: gathering", controls: [{ path: "gathering.from", label: "from frame", min: 0, max: 7 }, { path: "gathering.radius", label: "radius", min: 0, max: 60 }, { path: "gathering.alpha", label: "brightness", min: 0, max: 1, step: 0.05 }] },
  {
    title: "blast: sphere",
    controls: [
      { path: "sphere.start", label: "starts at", min: 0, max: 40 },
      { path: "sphere.swell", label: "frames out", min: 1, max: 30 },
      { path: "sphere.fade", label: "frames fading", min: 1, max: 30 },
      { path: "sphere.fill", label: "fill", min: 0, max: 1, step: 0.02 },
      { path: "sphere.rim", label: "rim", min: 0, max: 8, step: 0.5 },
      { path: "sphere.dark", label: "dark line", min: 0, max: 8, step: 0.5 },
    ],
  },
  { title: "blast: streaks", controls: [{ path: "streaks.count", label: "how many", min: 0, max: 40 }, { path: "streaks.length", label: "length", min: 0, max: 60 }, { path: "streaks.width", label: "width", min: 0, max: 6, step: 0.5 }] },
  {
    title: "blast: the rest",
    controls: [
      { path: "core.frames", label: "white middle: frames", min: 0, max: 12 },
      { path: "core.radius", label: "size", min: 0, max: 50 },
      { path: "rings.after", label: "rings after", min: 0, max: 20 },
      { path: "white.frames", label: "white arena: frames", min: 0, max: 12 },
      { path: "colours.light", label: "light", colour: true },
      { path: "colours.dark", label: "dark", colour: true },
    ],
  },
];

const shock = (look: Look) => look as unknown as ShockLook;

function draw(ctx: CanvasRenderingContext2D, zoom: number, look: ShockLook, marks: Mark[], [x, y]: [number, number]): void {
  for (const tone of ["dark", "light"] as const) {
    ctx.save();
    // light is added, as the game's layer is ("add")
    ctx.globalCompositeOperation = tone === "light" ? "lighter" : "source-over";
    ctx.scale(zoom, zoom);
    ctx.translate(x, y);
    for (const m of marks.filter((mark) => mark.tone === tone)) {
      ctx.globalAlpha = Math.max(0, Math.min(1, m.alpha));
      ctx.fillStyle = ctx.strokeStyle = look.colours[tone];
      ctx.beginPath();
      if (m.shape === "line") {
        ctx.lineWidth = m.width;
        ctx.moveTo(...m.from);
        ctx.lineTo(...m.to);
        ctx.stroke();
      } else {
        ctx.arc(0, 0, Math.max(0, m.radius), 0, 2 * Math.PI);
        if (m.shape === "disc") ctx.fill();
        else {
          ctx.lineWidth = m.width;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}

export const BREAK: Effect = {
  name: "combo-break",
  label: "Combo break",
  groups: GROUPS,
  // the curl, then the blast to its last mark, and a breath
  length: (look) => GATHER_FRAMES + shockLast(shock(look)) + 20,
  draw(ctx, zoom, look, frame, at) {
    const l = shock(look);
    // the floor: the middle is BLAST_MIDDLE over the feet
    const marks = frame < GATHER_FRAMES ? gatherAt(l, frame, BLAST_MIDDLE) : shockAt(l, frame - GATHER_FRAMES, REACH);
    draw(ctx, zoom, l, marks, at);
  },
  white: (look, frame) => frame >= GATHER_FRAMES && frame - GATHER_FRAMES < shock(look).white.frames,
  start: (x, floor) => [x, floor - BLAST_MIDDLE],
};
