import type { Group, Look } from "./controls";
import type { Body } from "./scene";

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
  /** `frame` frames after it was fired, at `at` (game px), turned to `facing`, on a canvas of `zoom` px a game px; `body` is fighter 1's drawing, for an effect made of him. */
  draw(ctx: CanvasRenderingContext2D, zoom: number, look: Look, frame: number, at: [number, number], facing: 1 | -1, body: Body | null): void;
  /** What of it is drawn behind the fighters, before them; the same arguments as `draw`. */
  drawUnder?(ctx: CanvasRenderingContext2D, zoom: number, look: Look, frame: number, at: [number, number], facing: 1 | -1, body: Body | null): void;
  /** How dark the arena is on `frame`, 0..1, black laid over it as the game's stage lays it. */
  dark?(look: Look, frame: number): number;
  /** Whether the arena is white on `frame`. */
  white?(look: Look, frame: number): boolean;
  /** Where it goes off by itself, by fighter 1 standing at `x` on `floor` in `body`: where it is moved from. */
  start(x: number, floor: number, facing: 1 | -1, body: Body | null): [number, number];
}
