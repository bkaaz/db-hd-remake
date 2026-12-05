import { textDots, textWidth } from "./font";
import { flashStep, layersOf, LAYER } from "./health";
import { kiBars } from "./ki";

/**
 * One side's corner of the HUD, drawn in the game's pixels: a single outline
 * round the portrait; the layers' marks and the fatigue line above the health,
 * the ki bars under it, the name below. Player two's is player one's
 * mirrored; the letters and the face are only placed, never mirrored.
 *
 * In two halves because the frame, the face and the name are thousands of
 * single pixels that never change, drawn once; the bars are drawn from
 * `panelLook`, which says what they show in pixels, so a meter that moves by
 * less than one is not drawn again.
 */

export interface PanelState {
  shown: number;
  ki: number;
  /** How tired, 0..1. */
  fatigue: number;
  frame: number;
}

/** What a panel's bars show, in pixels and colours: two equal looks are one picture. */
export interface PanelLook {
  /** A colour per layer's mark. */
  marks: string[];
  fatigue: number;
  fatigueColour: string;
  /** The layer under the top one, if any. */
  under: string | null;
  health: number;
  healthColour: string | null;
  /** Rows lit, per ki bar. */
  ki: number[];
}

/** The panels' height: nothing of them reaches lower. */
export const PANEL_HEIGHT = 42;

const LINE = "#efefef";
const BLACK = "#000000";
const DARK = "#302420";
/** Ki's bars: a colour per row from the top, light to dark, and a row not yet filled. */
const KI_ROWS = ["#b5ebff", "#8cdcff", "#63c6ff", "#63c6ff", "#4aaef0", "#4aaef0", "#2a8ad0", "#2a8ad0"];
const KI_EMPTY = "#203040";
/** The layers, the last first: the original's yellow, then darker shades of it. */
const LAYERS = ["#ffff6b", "#f7d639", "#deb521", "#bd9410"];
/** Fatigue's colour by how full it is: pale, then yellow, orange, red. */
const FATIGUE: [number, string][] = [[0.25, "#e8e8d0"], [0.5, "#f8d040"], [0.75, "#f88828"], [Infinity, "#e82010"]];
/** The last layer's flash ($00:C6DE): dark red, yellow, orange, red. */
const FLASH = ["#630000", "#ffff6b", "#ffad10", "#e73100"];

/** The outline, player one's way round; every edge level, upright or at 45°. Its black edge is the screen's first row and column. */
const SHAPE: [number, number][] = [[1, 1], [119, 1], [126, 8], [126, 19], [106, 19], [96, 29], [38, 29], [38, 38], [1, 38]];

function inside(px: number, py: number): boolean {
  let at = false;
  for (let i = 0, j = SHAPE.length - 1; i < SHAPE.length; j = i++) {
    const [xi, yi] = SHAPE[i];
    const [xj, yj] = SHAPE[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) at = !at;
  }
  return at;
}
/** The pixels inside the outline, worked out once. */
const INSIDE: [number, number][] = [];
for (let y = 1; y <= 38; y++) for (let x = 1; x <= 126; x++) if (inside(x + 0.5, y + 0.5)) INSIDE.push([x, y]);

/**
 * How far down black reaches in each column of this side's half, so a camera
 * risen past the arena's top shows no edge above the frame or beside it; under
 * the frame the arena stays seen.
 */
const SKY = Array.from({ length: 128 }, (_, x) => (x < 1 ? 40 : x <= 119 ? 1 : Math.min(8, 1 + x - 119)));

/** Where a side draws: player two's x mirrored. */
function pen(g: CanvasRenderingContext2D, side: 0 | 1) {
  const width = g.canvas.width;
  const X = (x: number, w: number) => (side ? width - x - w : x);
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    if (w <= 0 || h <= 0) return;
    g.fillStyle = c;
    g.fillRect(X(x, w), y, w, h);
  };
  return { X, rect };
}

/** What never changes: the frame, the face and the name. */
export function drawPanelFrame(g: CanvasRenderingContext2D, side: 0 | 1, name: string, face: CanvasImageSource | null): void {
  const { X, rect } = pen(g, side);
  const line = ([x0, y0]: [number, number], [x1, y1]: [number, number], c: string) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) rect(x0 + Math.round(((x1 - x0) * k) / n), y0 + Math.round(((y1 - y0) * k) / n), 1, 1, c);
  };
  const outline = (dx: number, dy: number, c: string) => SHAPE.forEach((p, k) => line([p[0] + dx, p[1] + dy], [SHAPE[(k + 1) % SHAPE.length][0] + dx, SHAPE[(k + 1) % SHAPE.length][1] + dy], c));

  SKY.forEach((h, x) => rect(x, 0, 1, h, BLACK));

  // the frame: a black line outside the white one, so it reads on any arena, and black inside
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) outline(dx, dy, BLACK);
  for (const [x, y] of INSIDE) rect(x, y, 1, 1, BLACK);
  outline(0, 0, LINE);
  line([38, 2], [38, 28], LINE);
  // the health's rails
  rect(41, 10, 82, 1, LINE);
  rect(41, 16, 82, 1, LINE);

  if (face) {
    const at = X(4, 32);
    g.save();
    if (side) {
      g.translate(2 * at + 32, 0);
      g.scale(-1, 1);
    }
    g.drawImage(face, at, 4);
    g.restore();
  }

  // the name, outlined in black
  const left0 = X(42, textWidth(name));
  const dots = textDots(name);
  g.fillStyle = BLACK;
  for (const [x, y] of dots) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) g.fillRect(left0 + x + dx, 32 + y + dy, 1, 1);
  g.fillStyle = "#ffffff";
  for (const [x, y] of dots) g.fillRect(left0 + x, 32 + y, 1, 1);
}

export function panelLook(s: PanelState): PanelLook {
  const { count, left } = layersOf(s.shown);
  // the last layer is the original's yellow, and flashes
  const flash = flashStep(s.shown, s.frame);
  return {
    marks: LAYERS.map((c, k) => (k < count ? c : DARK)),
    fatigue: Math.round(26 * Math.min(1, s.fatigue)),
    fatigueColour: FATIGUE.find(([below]) => s.fatigue < below)![1],
    under: count > 1 ? LAYERS[count - 2] : null,
    health: count > 0 ? Math.round((80 * left) / LAYER) : 0,
    healthColour: count === 0 ? null : count === 1 && flash !== null ? FLASH[flash] : LAYERS[count - 1],
    ki: kiBars(s.ki).map((v) => Math.round(v * KI_ROWS.length)),
  };
}

/** What changes, over the frame: the layers' marks, fatigue, health and ki. */
export function drawPanelBars(g: CanvasRenderingContext2D, side: 0 | 1, look: PanelLook): void {
  const { rect } = pen(g, side);
  // how many layers are left: a square each, in its shade
  look.marks.forEach((c, k) => rect(42 + 6 * k, 4, 4, 4, c));
  // fatigue: its line fills, and reddens as it does
  rect(91, 5, 26, 2, DARK);
  rect(91, 5, look.fatigue, 2, look.fatigueColour);
  // health: the top layer drains over the next
  rect(42, 12, 80, 3, look.under ?? BLACK);
  if (look.healthColour) rect(42, 12, look.health, 3, look.healthColour);
  // ki: a bar a level, leaning `/`, the one filling grown from its bottom row
  look.ki.forEach((lit, k) => {
    KI_ROWS.forEach((c, r) => rect(43 + 8 * k + Math.floor((7 - r) / 2), 20 + r, 4, 1, r >= KI_ROWS.length - lit ? c : KI_EMPTY));
  });
}
