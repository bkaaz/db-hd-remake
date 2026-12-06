/**
 * The energy shapes drawn by code — a wave and a shot with a tail, the flare
 * at the hands they leave — as the lab's effects. Pixels of the energy
 * palette, laid the brighter over the dimmer (`src/fx/energy.ts`), the hands
 * where the effect is put.
 */

import { ENERGY_BLUE, type Shape } from "../../../src/fx/energy";
import { drawFlare } from "../../../src/fx/flare";
import { launchAt } from "../../../src/fx/launch";
import { drawShot } from "../../../src/fx/shot";
import { STREAK_STYLES, type StreakStyle } from "../../../src/fx/streaks";
import { drawWave } from "../../../src/fx/wave";
import type { Group, Look } from "./controls";
import type { Effect } from "./effect";

/** The picture's room each side of the hands, px. */
const ROOM = 256;
const HEIGHT = 224;
/** Frames a fired one stays out before it is fired again. */
const HOLD = 60;

const MOTION: Group = {
  title: "motion",
  controls: [
    { path: "style", label: "streaks", options: STREAK_STYLES },
    { path: "density", label: "how many %", min: 0, max: 100 },
    { path: "slen", label: "length", min: 1, max: 40 },
    { path: "speed", label: "speed (tenths of px/frame)", min: 0, max: 100 },
    { path: "dim", label: "darkness %", min: 0, max: 80 },
    { path: "edge", label: "edges: how far (tenths of px)", min: 0, max: 40 },
    { path: "every", label: "every n frames", min: 1, max: 30 },
  ],
};
const FLARE: Group = {
  title: "flare at the hands",
  controls: [
    { path: "flare", label: "on", toggle: true },
    { path: "fhalf", label: "height (half)", min: 4, max: 40 },
    { path: "fback", label: "rays: how far", min: 0, max: 80 },
    { path: "ffwd", label: "forward %", min: 0, max: 100 },
    { path: "frays", label: "how many", min: 0, max: 80 },
    { path: "fspeed", label: "speed (tenths)", min: 1, max: 60 },
    { path: "launch", label: "fire: frames", min: 6, max: 120 },
  ],
};

const n = (look: Look, key: string) => look[key] as number;

/** The shapes of a frame: the body grown as fired (`launch.ts`), the flare at the hands. */
function shapes(kind: "wave" | "shot", look: Look, frame: number): Shape[] {
  const l = launchAt(frame, n(look, "launch"));
  const streaks = { style: look.style as StreakStyle, density: n(look, "density") / 100, length: n(look, "slen"), speed: n(look, "speed") / 10, dim: n(look, "dim") / 100 };
  const flicker = { amount: n(look, "edge") / 10, every: n(look, "every") };
  let body: Shape;
  if (kind === "wave") {
    // the head starts touching the hands from in front — one shape with the flare — and is carried out
    const head = n(look, "head") * l.size;
    const length = 2 * head + l.reach * Math.max(0, n(look, "length") - 2 * head);
    body = drawWave({ length, body: n(look, "body") * l.size, head, streaks, flicker }, frame);
  } else {
    const ball = n(look, "ball") * l.size;
    body = drawShot({ tail: ball + l.reach * Math.max(0, n(look, "tail") - ball), ball, streaks, flicker }, frame);
  }
  if (!look.flare) return [body];
  const f = { half: n(look, "fhalf"), back: n(look, "fback"), forward: n(look, "ffwd") / 100, rays: n(look, "frays"), speed: n(look, "fspeed") / 10, open: l.flare };
  return [body, drawFlare(f, frame)];
}

/** The shapes laid over one another, hands at (ROOM, y), facing right. */
function laid(list: Shape[], y: number): HTMLCanvasElement {
  const w = 2 * ROOM;
  const index = new Uint8Array(w * HEIGHT);
  for (const { picture: p, hands } of list) {
    const left = ROOM - hands[0], top = Math.round(y - hands[1]);
    for (let py = 0; py < p.height; py++) {
      for (let px = 0; px < p.width; px++) {
        const sx = left + px, sy = top + py;
        if (sx < 0 || sy < 0 || sx >= w || sy >= HEIGHT) continue;
        index[sy * w + sx] = Math.max(index[sy * w + sx], p.pixels[py * p.width + px]);
      }
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, HEIGHT);
  index.forEach((i, k) => i && img.data.set([...ENERGY_BLUE[i], 255], k * 4));
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function energy(kind: "wave" | "shot", label: string, body: Group): Effect {
  return {
    name: kind,
    label,
    groups: [body, MOTION, FLARE],
    length: (look) => n(look, "launch") + HOLD,
    draw(ctx, zoom, look, frame, [x, y], facing) {
      const picture = laid(shapes(kind, look, frame), y);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(x * zoom, 0);
      ctx.scale(facing * zoom, zoom);
      ctx.drawImage(picture, -ROOM, 0);
      ctx.restore();
    },
    // the hands, before a fighter's middle and a little above it
    start: (x, floor, facing) => [x + facing * 20, floor - 46],
  };
}

export const WAVE = energy("wave", "Wave", {
  title: "wave",
  controls: [
    { path: "length", label: "length", min: 20, max: 240 },
    { path: "body", label: "body (half)", min: 3, max: 40 },
    { path: "head", label: "head radius", min: 3, max: 50 },
  ],
});

export const SHOT = energy("shot", "Shot with a tail", {
  title: "shot",
  controls: [
    { path: "tail", label: "tail", min: 0, max: 240 },
    { path: "ball", label: "ball radius", min: 2, max: 30 },
  ],
});
