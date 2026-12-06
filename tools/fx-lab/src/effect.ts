import type { Group, Look } from "./controls";

/**
 * What the lab asks of an effect: its controls over the look in
 * `data/fx/<name>.json`, how long one firing lasts, and a frame of it drawn
 * where it goes off. Every effect the lab shows is one of these.
 */
export interface Effect {
  /** Its file's name in `data/fx/`. */
  name: string;
  label: string;
  groups: Group[];
  /** Frames one firing plays before it starts again. */
  length(look: Look): number;
  /** `frame` frames after it was fired, at `at` (game px), turned to `facing`, on a canvas of `zoom` px a game px. */
  draw(ctx: CanvasRenderingContext2D, zoom: number, look: Look, frame: number, at: [number, number], facing: 1 | -1): void;
  /** Whether the arena is white on `frame`. */
  white?(look: Look, frame: number): boolean;
  /** Where it goes off by itself, for a fighter standing at `x` on `floor`: where it is moved from. */
  start(x: number, floor: number, facing: 1 | -1): [number, number];
}
