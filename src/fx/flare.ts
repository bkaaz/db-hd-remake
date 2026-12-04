/**
 * The light at the hands as a wave leaves them: a tall, thin flare across the
 * wave's line — the cartridge's own base (`kame_base`) is as tall as both
 * hands and a few px wide — and rays thrown out from all of its height, back
 * and forward, so the wave is seen to come out of both hands, not a point.
 * Pure: a picture per frame, and where in it the hands are.
 */

import { across, fromBrightness, roll, type Shape } from "./energy";
import { edgeAt } from "./streaks";

export interface FlareLook {
  /** Half the flare's height, px. */
  half: number;
  /** How far the rays fly before they are gone, px. */
  back: number;
  /** Share of the rays thrown forward, along the wave, rather than back: 0..1. */
  forward: number;
  rays: number;
  /** px a frame a ray flies. */
  speed: number;
  /** 0..1: how far it has opened — 0 nothing, 1 full; the lab grows it as the wave is fired. */
  open: number;
}

/** How wide the flare's core is against its height. */
const THIN = 0.2;
/** How far a ray at the flare's tip turns away from straight back. */
const FAN = 0.9;
const RAY_LEN = 0.35;
/** Where along the flare's half-height a forward ray may start, at the nearest. */
const FORWARD_FROM = 0.5;

export function drawFlare(look: FlareLook, frame: number): Shape {
  const half = look.half * look.open;
  const wide = Math.max(1.5, half * THIN);
  const width = 2 * (Math.ceil(look.back + wide) + 3) + 1;
  const height = 2 * Math.ceil(half + look.back * Math.sin(FAN) + 2) + 1;
  const hands: [number, number] = [(width - 1) / 2, (height - 1) / 2];
  const bright = new Float32Array(width * height);
  const plot = (x: number, y: number, v: number) => {
    const xi = Math.round(x), yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= width || yi >= height) return;
    bright[yi * width + xi] = Math.max(bright[yi * width + xi], v);
  };

  // the core: a lens, white in its middle, its outline flickering
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x - hands[0]) / wide, dy = (y - hands[1]) / Math.max(1, half);
      const r = 1 + edgeAt({ amount: 0.15, every: 3 }, (Math.atan2(dy, dx) + Math.PI) * 20, frame, 7);
      plot(x, y, Math.min(1, 1.6 * across(Math.hypot(dx, dy), r)) * Math.min(1, 2 * look.open));
    }
  }

  // the rays: each leaves its own height of the flare, fanning out, dimming as it goes
  for (let i = 0; i < look.rays; i++) {
    const way = roll(i, 25) < look.forward ? 1 : -1;
    // forward ones leave the flare's ends: from its middle they would run inside the wave, unseen
    const r = roll(i, 21) * 2 - 1;
    const from = (way > 0 ? Math.sign(r) * (FORWARD_FROM + (1 - FORWARD_FROM) * Math.abs(r)) : r) * half;
    const turn = FAN * (from / Math.max(1, look.half)) + 0.15 * (roll(i, 22) - 0.5);
    const cycle = Math.max(1, look.back / Math.max(0.1, look.speed));
    const t = ((frame + roll(i, 23) * cycle) % cycle) / cycle;
    const len = look.back * RAY_LEN * (0.5 + roll(i, 24));
    const start = t * look.back;
    for (let d = start; d < start + len; d += 0.5) {
      plot(hands[0] + way * d * Math.cos(turn), hands[1] + d * Math.sin(turn), (1 - t) * (1 - (d - start) / len) * look.open);
    }
  }
  return { picture: fromBrightness(width, height, bright), hands };
}
