import { roll } from "./energy";
import { ringsAt, RINGS_LAST } from "./rings";
import type { ScreenCue } from "../screen";

/**
 * The combo break's look, after Burst Limit's mega crush (`inspiration.md`).
 * As he curls up: a small flash, rays rising off the floor, a pale sphere
 * gathering round him. As it goes off: a clear sphere swelling out to the
 * blast's reach, streaks shot out past it, a white flash at his middle, then
 * the rings (`rings.ts`). Its rim and streaks are light with a dark line
 * beside: white alone was lost in the arena's flash and on a pale arena
 * (owner, 2026-12-06), dark alone on a dark one. Pure: a frame's marks,
 * sprite px from his middle, y down. Its numbers are `data/fx/combo-break.json`,
 * set in the FX lab.
 */

/** Added light, or ink drawn over. */
export type Tone = "light" | "dark";

export type Mark =
  | { shape: "disc"; radius: number; alpha: number; tone: Tone }
  | { shape: "ring"; radius: number; width: number; alpha: number; tone: Tone }
  | { shape: "line"; from: [number, number]; to: [number, number]; width: number; alpha: number; tone: Tone };

/** The look's numbers: sprite px, frames, alphas 0..1. */
export interface ShockLook {
  /** As he curls up: a small flash and its ring, each growing a frame. */
  flash: { frames: number; radius: number; grow: number; ring: number; ringGrow: number; alpha: number };
  /** Rising off the floor across `spread` px: `rise` px tall at first, `speed` px a frame taller. */
  rays: { count: number; frames: number; spread: number; rise: number; speed: number; width: number };
  /** The sphere gathering round him from frame `from`, shrinking `shrink` px as it brightens. */
  gathering: { from: number; radius: number; shrink: number; alpha: number };
  /** The blast's sphere: from `start` px out to the reach in `swell` frames, gone in `fade`; its rim and the dark line outside it, px wide. */
  sphere: { start: number; swell: number; fade: number; fill: number; rim: number; dark: number };
  streaks: { count: number; length: number; width: number };
  /** The white flash at his middle as it goes off. */
  core: { frames: number; radius: number };
  /** Frames after it goes off that the rings start. */
  rings: { after: number };
  /** Frames the arena is white as it goes off, counted through the hit pause it lands with. */
  white: { frames: number };
  /** `#rrggbb`. */
  colours: { light: string; dark: string };
}

/** Frames he curls up for: the template's `burst`. */
export const GATHER_FRAMES = 8;

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/** The curl's marks, `frame` frames into it; `floor` px below his middle, or null in the air. */
export function gatherAt(look: ShockLook, frame: number, floor: number | null): Mark[] {
  if (frame < 0 || frame >= GATHER_FRAMES) return [];
  const { flash, rays, gathering } = look;
  const marks: Mark[] = [];
  if (frame < flash.frames) {
    const a = flash.alpha * (1 - frame / flash.frames);
    marks.push({ shape: "disc", radius: flash.radius + flash.grow * frame, alpha: a, tone: "light" });
    marks.push({ shape: "ring", radius: flash.ring + flash.ringGrow * frame, width: 2, alpha: a, tone: "light" });
  }
  if (floor !== null && frame < rays.frames) {
    for (let i = 0; i < rays.count; i++) {
      const x = (roll(i, 7) - 0.5) * rays.spread;
      const top = floor - (rays.rise + rays.speed * frame) * (0.7 + 0.6 * roll(i, 11));
      marks.push({ shape: "line", from: [x, floor], to: [x, top], width: rays.width, alpha: 1 - frame / rays.frames, tone: "light" });
    }
  }
  if (frame >= gathering.from) {
    const t = (frame - gathering.from) / Math.max(1, GATHER_FRAMES - 1 - gathering.from);
    const radius = gathering.radius - gathering.shrink * t;
    marks.push({ shape: "disc", radius, alpha: 0.16 * gathering.alpha * t, tone: "light" });
    marks.push({ shape: "ring", radius, width: 1 + 2 * t, alpha: gathering.alpha * (1 / 3 + (2 / 3) * t), tone: "light" });
  }
  return marks;
}

/** The blast's marks, `frame` frames after it went off, out to `reach` px. */
export function shockAt(look: ShockLook, frame: number, reach: number): Mark[] {
  if (frame < 0 || frame >= shockLast(look)) return [];
  const { sphere, streaks, core } = look;
  const marks: Mark[] = [];
  const r = sphere.start + (reach - sphere.start) * easeOut(Math.min(1, frame / sphere.swell));
  if (frame < sphere.swell + sphere.fade) {
    const a = frame < sphere.swell ? 1 : 1 - (frame - sphere.swell) / sphere.fade;
    marks.push({ shape: "disc", radius: r, alpha: sphere.fill * a, tone: "light" });
    marks.push({ shape: "ring", radius: r + (sphere.rim + sphere.dark) / 2, width: sphere.dark, alpha: 0.85 * a, tone: "dark" });
    marks.push({ shape: "ring", radius: r, width: sphere.rim, alpha: 0.9 * a, tone: "light" });
  }
  if (frame >= 1 && frame <= sphere.swell) {
    const t = (frame - 1) / sphere.swell;
    for (let i = 0; i < streaks.count; i++) {
      const angle = ((i + roll(i, 3)) / streaks.count) * 2 * Math.PI;
      const near = r * (0.55 + 0.2 * roll(i, 5));
      const far = r + 6 + streaks.length * t * (0.6 + 0.8 * roll(i, 9));
      const at = (d: number): [number, number] => [Math.cos(angle) * d, Math.sin(angle) * d];
      // a light streak with a dark one beside it: read on a dark arena and on a pale one
      marks.push({ shape: "line", from: at(near + 2), to: at(far + 2), width: streaks.width, alpha: 0.8 * (1 - t), tone: "dark" });
      marks.push({ shape: "line", from: at(near), to: at(far), width: streaks.width, alpha: 0.95 * (1 - t), tone: "light" });
    }
  }
  if (frame < core.frames) marks.push({ shape: "disc", radius: core.radius + 2 * frame, alpha: 1 - frame / core.frames, tone: "light" });
  for (const ring of ringsAt(frame - look.rings.after, reach)) marks.push({ shape: "ring", ...ring, tone: "light" });
  return marks;
}

/** Frames until the blast's last mark is gone. */
export const shockLast = (look: ShockLook): number => Math.max(look.sphere.swell + look.sphere.fade, look.core.frames, look.rings.after + RINGS_LAST);

/** What the arena does `frame` frames after it went off: whitened on the first, given back `white.frames` later. */
export function whiteAt(look: ShockLook, frame: number): ScreenCue | null {
  if (look.white.frames <= 0) return null;
  return frame === 0 ? "white" : frame === look.white.frames ? "restore" : null;
}
