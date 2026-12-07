/**
 * The Aura lab: one fighter's drawing, enlarged, with the aura worked out
 * from it (`src/fx/aura.ts`) drawn behind him, going through its phases; a
 * style of `data/fx/auras.json` set by the controls and saved back. The
 * picks are kept in the address.
 */

import { toCanvas } from "../../../src/cartridge/canvas";
import { cartridge } from "../../../src/cartridge/romFile";
import { drawFighter } from "../../../src/cartridge/romSheets";
import { dataDirs, readData } from "../../../src/data/files";
import type { FrameDef } from "../../../src/entity/entityFile";
import { auraCentres, auraOf, auraPhase, shapeOf, type AuraPx, type AuraStyle } from "../../../src/fx/aura";
import type { DrawingsFile } from "../../../src/rom/derived";
import type { Rgba } from "../../../src/sprites/png";
import { buildControls, type Group, type Look } from "../../fx-lab/src/controls";

const FILE = "/data/fx/auras.json";
const SAID = "aura-lab.said";
const GROUPS: Group[] = [
  { title: "outline", controls: [{ path: "colours.0", label: "by him", colour: true }, { path: "colours.1", label: "outside", colour: true }, { path: "smooth", label: "rounds over px", min: 0, max: 6 }] },
  {
    title: "licks",
    controls: [
      { path: "licks.density", label: "how many", min: 0, max: 1, step: 0.05 },
      { path: "licks.low", label: "shortest px", min: 0, max: 10 },
      { path: "licks.high", label: "tallest px", min: 0, max: 14 },
      { path: "licks.up", label: "keep to his top", min: 0, max: 1, step: 0.05 },
    ],
  },
  { title: "life", controls: [{ path: "phases", label: "phases", min: 1, max: 6 }, { path: "every", label: "frames each", min: 1, max: 12 }, { path: "swap", label: "colours swap", toggle: true }, { path: "seed", label: "seed", min: 1, max: 50 }] },
];

/** A big style's controls: the field and its flames in place of the outline and its licks. */
const BIG: Group[] = [
  { title: "colours", controls: [{ path: "colours.0", label: "field", colour: true }, { path: "colours.1", label: "rim", colour: true }, { path: "big.rim", label: "rim px", min: 0, max: 4 }] },
  { title: "field", controls: [{ path: "big.spread", label: "stands off him px", min: 1, max: 20 }, { path: "big.round", label: "rounds over px", min: 0, max: 10 }, { path: "big.centres", label: "middles it goes out from", min: 1, max: 8 }, { path: "big.cover", label: "a middle within px of all of him (0: off)", min: 0, max: 40 }, { path: "big.tips", label: "a middle at his far ends past px (0: off)", min: 0, max: 40 }, { path: "big.upFromLow", label: "flames only up near his feet", toggle: true }, { path: "big.low", label: "his lowest share counted as near them", min: 0.1, max: 0.9, step: 0.05 }, { path: "big.lowSpread", label: "stands off him px near his feet", min: 0, max: 20 }] },
  {
    title: "flames",
    controls: [
      { path: "big.flames.count", label: "how many", min: 0, max: 40 },
      { path: "big.flames.tall", label: "how tall px", min: 0, max: 16 },
      { path: "big.flames.wide", label: "how wide", min: 0.01, max: 0.2, step: 0.01 },
      { path: "big.flames.rise", label: "taller above him", min: 0, max: 3, step: 0.1 },
      { path: "big.flames.upward", label: "flames point up", min: 0, max: 1, step: 0.05 },
    ],
  },
  GROUPS[2],
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const value = (id: string) => $<HTMLSelectElement>(id).value;
const params = new URLSearchParams(location.search);

let styles: Record<string, AuraStyle> = {};
let sheet: { canvas: HTMLCanvasElement; pixels: Rgba; frames: Record<string, FrameDef> } | null = null;
let frame = 0;
let playing = true;
/** The aura of each phase for the drawing and style shown, worked out once. */
let phases: AuraPx[][] = [];
/** The middles the aura goes out from, shown on him. */
let centres: { at: [number, number]; upOnly: boolean; added: boolean }[] = [];

function options(id: string, list: string[], fallback: string): void {
  const v = params.get(id) ?? fallback;
  $(id).innerHTML = list.map((o) => `<option${o === v ? " selected" : ""}>${o}</option>`).join("");
}

function remember(): void {
  const p = new URLSearchParams(["fighter", "drawing", "style", "zoom"].map((id) => [id, value(id)]));
  history.replaceState(null, "", `?${p}`);
}

const style = (): AuraStyle => styles[value("style")];
/** A candle's controls: its tears in place of the flames round the field. */
const CANDLE: Group[] = [
  BIG[0],
  BIG[1],
  {
    title: "candle",
    controls: [
      { path: "big.candle.width", label: "flames wide below px", min: 1, max: 24 },
      { path: "big.candle.tall", label: "how tall px", min: 0, max: 60 },
      { path: "big.candle.curve", label: "slimmer to their tip", min: 0.3, max: 4, step: 0.1 },
      { path: "big.candle.sway", label: "tips sway px", min: 0, max: 12 },
      { path: "big.candle.whole", label: "one big flame round him (0: none)", min: 0, max: 1.5, step: 0.05 },
    ],
  },
  GROUPS[2],
];
/** A fuzz's controls: its fraying cloud and specks, Gotenks's charge. */
const FUZZ: Group[] = [
  BIG[0],
  { title: "field", controls: [{ path: "big.spread", label: "stands off him px", min: 0, max: 20 }, { path: "big.round", label: "rounds over px", min: 0, max: 10 }, { path: "big.centres", label: "middles it goes out from", min: 1, max: 8 }, { path: "big.cover", label: "a middle within px of all of him (0: off)", min: 0, max: 40 }, { path: "big.tips", label: "a middle at his far ends past px (0: off)", min: 0, max: 40 }] },
  {
    title: "fuzz",
    controls: [
      { path: "big.fuzz.out", label: "edge frays out px", min: 0, max: 16 },
      { path: "big.fuzz.grain", label: "humps wide px", min: 1, max: 20 },
      { path: "big.fuzz.rough", label: "fine fringe", min: 0, max: 1, step: 0.05 },
      { path: "big.fuzz.specks", label: "specks", min: 0, max: 0.3, step: 0.01 },
      { path: "big.fuzz.reach", label: "specks float out px", min: 0, max: 16 },
    ],
  },
  GROUPS[2],
];
/** A column's controls: Goku's own charge. */
const COLUMN: Group[] = [
  { title: "colours", controls: [...BIG[0].controls, { path: "colours.2", label: "streaks", colour: true }] },
  { title: "field", controls: [{ path: "big.spread", label: "stands off him px", min: 0, max: 20 }, { path: "big.centres", label: "middles it goes out from", min: 1, max: 8 }, { path: "big.cover", label: "a middle within px of all of him (0: off)", min: 0, max: 40 }, { path: "big.tips", label: "a middle at his far ends past px (0: off)", min: 0, max: 40 }] },
  {
    title: "column",
    controls: [
      { path: "big.column.rise", label: "narrows going up (less: taller)", min: 0.1, max: 2, step: 0.05 },
      { path: "big.column.fall", label: "narrows going down to his feet", min: 0.1, max: 4, step: 0.05 },
      { path: "big.column.teeth", label: "side teeth deep px", min: 0, max: 12 },
      { path: "big.column.period", label: "side teeth every px", min: 2, max: 20 },
      { path: "big.column.crown", label: "crown spikes tall px", min: 0, max: 40 },
      { path: "big.column.spikes", label: "crown spikes", min: 1, max: 12 },
      { path: "big.column.streaks", label: "streaks inside", min: 0, max: 1, step: 0.05 },
      { path: "big.column.streakLen", label: "streaks broken every px", min: 1, max: 30 },
      { path: "big.column.legs", label: "his lowest share only outlined (legs)", min: 0, max: 0.8, step: 0.05 },
      { path: "big.column.hug", label: "outline round him px", min: 0, max: 10 },
    ],
  },
  {
    title: "flames",
    controls: [
      { path: "big.column.tears.width", label: "flames wide below px (candle's)", min: 1, max: 16 },
      { path: "big.column.tears.tall", label: "how tall px", min: 0, max: 50 },
      { path: "big.column.tears.curve", label: "slimmer to their tip", min: 0.3, max: 4, step: 0.1 },
      { path: "big.column.tears.sway", label: "tips sway px", min: 0, max: 12 },
      { path: "big.column.tears.every", label: "one every px", min: 2, max: 20 },
    ],
  },
  GROUPS[2],
];
/** The controls for the style picked: column, fuzz, candle, big or small. */
const groups = (): Group[] => (style()?.big?.column ? COLUMN : style()?.big?.fuzz ? FUZZ : style()?.big?.candle ? CANDLE : style()?.big ? BIG : GROUPS);

/** Every phase's aura for the drawing picked, again. */
function work(): void {
  const f = sheet?.frames[value("drawing")];
  const s = style();
  if (!sheet || !f || !s) return void (phases = []);
  const drawn = shapeOf(sheet.pixels, f, s);
  phases = Array.from({ length: Math.max(1, s.phases) }, (_, p) => auraOf(drawn, f.w, f.h, s, p));
  centres = auraCentres(drawn, f.w, f.h, s);
}

/** Worked out again at the next screen frame, once however many inputs a dragged slider sends before it. */
let due = false;
function later(): void {
  if (due) return;
  due = true;
  requestAnimationFrame(() => {
    due = false;
    work();
  });
}

async function loadFighter(): Promise<void> {
  const name = value("fighter");
  const drawings = (await readData<DrawingsFile>(`entities/${name}/drawings.json`)) ?? {};
  const drawn = drawFighter(await cartridge(), name, undefined, drawings);
  sheet = drawn && { canvas: toCanvas(drawn.sheet), pixels: drawn.sheet, frames: drawn.frames };
  const ids = Object.keys(sheet?.frames ?? {}).filter((id) => !id.startsWith("shadow"));
  options("drawing", ids, ids.includes("18_core") ? "18_core" : (ids[0] ?? ""));
}

async function loadStyles(): Promise<void> {
  styles = ((await (await fetch(FILE, { cache: "no-store" })).json()) as { styles: Record<string, AuraStyle> }).styles;
  options("style", Object.keys(styles), Object.keys(styles)[0]);
  buildControls($("controls"), groups(), style() as unknown as Look, later);
  work();
}

function render(): void {
  const f = sheet?.frames[value("drawing")];
  const zoom = Number(value("zoom")) || 4;
  const canvas = $<HTMLCanvasElement>("screen");
  // the picture cut to him and every phase of his aura, a few px round: nothing to scroll down to
  const all = phases.flat();
  const left = Math.min(0, ...all.map((a) => a.x)) - 4, top = Math.min(0, ...all.map((a) => a.y)) - 4;
  const right = Math.max(f?.w ?? 64, ...all.map((a) => a.x + 1)) + 4, bottom = Math.max(f?.h ?? 64, ...all.map((a) => a.y + 1)) + 4;
  const [padX, padY] = [-left, -top];
  canvas.width = (right - left) * zoom;
  canvas.height = (bottom - top) * zoom;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = $<HTMLInputElement>("bg").value;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!sheet || !f) return;
  const s = style();
  const p = s ? auraPhase(s, frame) : 0;
  for (const a of phases[p] ?? []) {
    ctx.fillStyle = a.colour;
    ctx.fillRect((a.x + padX) * zoom, (a.y + padY) * zoom, zoom, zoom);
  }
  ctx.drawImage(sheet.canvas, f.x, f.y, f.w, f.h, padX * zoom, padY * zoom, f.w * zoom, f.h * zoom);
  // the middles, marked over him
  ctx.lineWidth = 2;
  for (const { at: [cx, cy], upOnly, added } of centres) {
    // up only, near his feet: cyan; added for a thin part or a far end of him: orange
    ctx.strokeStyle = upOnly ? "#00e0ff" : added ? "#ff9000" : "#ff00ff";
    const x = (cx + padX) * zoom, y = (cy + padY) * zoom;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x + 6, y);
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 6);
    ctx.stroke();
  }
  $("phase").textContent = `phase ${p + 1} / ${phases.length}`;
}

async function start(): Promise<void> {
  options("fighter", dataDirs("entities"), "goku");
  options("zoom", ["2", "3", "4", "5", "6", "8"], "4");
  $("said").textContent = sessionStorage.getItem(SAID) ?? "";
  await Promise.all([loadFighter(), loadStyles()]);
  work();
  $("fighter").addEventListener("change", () => void loadFighter().then(() => (work(), remember())));
  for (const id of ["drawing", "style"]) $(id).addEventListener("change", () => {
    if (id === "style") buildControls($("controls"), groups(), style() as unknown as Look, later);
    work();
    remember();
  });
  $("zoom").addEventListener("change", remember);
  $("play").addEventListener("click", () => {
    playing = !playing;
    $("play").textContent = playing ? "pause" : "play";
  });
  $("revert").addEventListener("click", () => void loadStyles());
  $("save").addEventListener("click", async () => {
    const res = await fetch("/api/fx", { method: "POST", body: JSON.stringify({ name: "auras", data: { styles } }) });
    const said = res.ok ? `saved to data/fx/auras.json at ${new Date().toLocaleTimeString()}` : `not saved: ${(await res.json()).error}`;
    sessionStorage.setItem(SAID, said);
    $("said").textContent = said;
  });
  window.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    $("play").click();
    e.preventDefault();
  });
  remember();
  let last = performance.now();
  const tick = (now: number) => {
    if (playing && now - last >= 1000 / 60) {
      frame++;
      last = now;
    }
    render();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

void start();
