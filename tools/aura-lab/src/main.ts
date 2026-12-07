/**
 * The Aura lab: one fighter's drawing — or an animation of his played whole,
 * as the game plays it — enlarged, with the aura worked out round them
 * (`src/fx/aura.ts`, `auraUnion.ts`) drawn behind him, going through its
 * phases; a style of `data/fx/auras.json` set by the controls and saved
 * back. The picks are kept in the address.
 */

import { toCanvas } from "../../../src/cartridge/canvas";
import { cartridge } from "../../../src/cartridge/romFile";
import { drawFighter } from "../../../src/cartridge/romSheets";
import { dataDirs, readData } from "../../../src/data/files";
import type { FrameDef } from "../../../src/entity/entityFile";
import { auraCentres, auraPhase, shapeOf, type AuraPx, type AuraStyle } from "../../../src/fx/aura";
import { sweepLights, sweepOf, sweepReach } from "../../../src/fx/auraSweep";
import { auraOfAll, laidOver } from "../../../src/fx/auraUnion";
import type { DrawingsFile } from "../../../src/rom/derived";
import type { Rgba } from "../../../src/sprites/png";
import { buildPanel, type Group, type Look } from "../../fx-lab/src/controls";
import { groupsFor } from "./groups";
import { markMiddles } from "./marks";

const FILE = "/data/fx/auras.json";
const SAID = "aura-lab.said";
const FOLDED = "aura-lab.folded";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const value = (id: string) => $<HTMLSelectElement>(id).value;
const params = new URLSearchParams(location.search);
const ONE = "— one drawing —";

let styles: Record<string, AuraStyle> = {};
let sheet: { canvas: HTMLCanvasElement; pixels: Rgba; frames: Record<string, FrameDef> } | null = null;
let frame = 0;
let playing = true;
/** His animations: the drawings each plays and for how many frames. */
let anims: Record<string, { steps: { frame: string; dur: number }[] }> = {};
/** What is played: the drawing picked alone, or the animation's steps. */
let steps: { frame: string; dur: number }[] = [];
/** The aura of each phase round all the drawings played, worked out once, and their pivot in it. */
let phases: AuraPx[][] = [];
let pivot: [number, number] = [0, 0];
/** The middles the aura goes out from, shown on him. */
let centres: { at: [number, number]; upOnly: boolean; added: boolean }[] = [];

function options(id: string, list: string[], fallback: string): void {
  const v = params.get(id) ?? fallback;
  $(id).innerHTML = list.map((o) => `<option${o === v ? " selected" : ""}>${o}</option>`).join("");
}

function remember(): void {
  const p = new URLSearchParams(["fighter", "drawing", "anim", "style", "zoom"].map((id) => [id, value(id)]));
  history.replaceState(null, "", `?${p}`);
}

const style = (): AuraStyle => styles[value("style")];
/** The sections for the style picked, by its mode. */
const groups = (): Group[] => groupsFor(style());

/** Every phase's aura for what is played, again: round all its drawings laid at their pivots, as in the game. */
function work(): void {
  const anim = anims[value("anim")];
  steps = anim ? anim.steps.filter((st) => sheet?.frames[st.frame]) : [{ frame: value("drawing"), dur: 1 }];
  const s = style();
  const cuts = [...new Set(steps.map((st) => st.frame))].map((id) => sheet?.frames[id]).filter((f): f is FrameDef => !!f);
  if (!sheet || cuts.length === 0 || !s) return void (phases = []);
  const drawings = cuts.map((f) => ({ drawn: shapeOf(sheet!.pixels, f, s), w: f.w, h: f.h, anchor: f.anchor }));
  phases = Array.from({ length: Math.max(1, s.phases) }, (_, p) => auraOfAll(drawings, s, p).px);
  const all = laidOver(drawings);
  pivot = all.anchor;
  centres = auraCentres(all.drawn, all.w, all.h, s);
}

/** The step showing `at` frames on, the animation going round. */
function stepAt(at: number): { frame: string; dur: number } | undefined {
  const total = steps.reduce((sum, st) => sum + Math.max(1, st.dur), 0);
  let t = at % Math.max(1, total);
  for (const st of steps) if ((t -= Math.max(1, st.dur)) < 0) return st;
  return steps[0];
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
  anims = (await readData<typeof anims>(`entities/${name}/animations.json`)) ?? {};
  options("anim", [ONE, ...Object.keys(anims)], ONE);
}

async function loadStyles(): Promise<void> {
  styles = ((await (await fetch(FILE, { cache: "no-store" })).json()) as { styles: Record<string, AuraStyle> }).styles;
  options("style", Object.keys(styles), Object.keys(styles)[0]);
  buildPanel($("controls"), groups(), style() as unknown as Look, later, FOLDED);
  work();
}

function render(): void {
  const f = sheet?.frames[stepAt(frame)?.frame ?? ""];
  const zoom = Number(value("zoom")) || 4;
  const canvas = $<HTMLCanvasElement>("screen");
  // the picture cut to him and every phase of his aura, a few px round: nothing to scroll down to
  const all = phases.flat();
  const left = Math.min(0, ...all.map((a) => a.x)) - 4, top = Math.min(0, ...all.map((a) => a.y)) - 4;
  const right = Math.max(64, ...all.map((a) => a.x + 1)) + 4, bottom = Math.max(64, ...all.map((a) => a.y + 1)) + 4;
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
  // the drawing shown, its pivot on theirs
  const [bx, by] = [padX + pivot[0] - f.anchor[0], padY + pivot[1] - f.anchor[1]];
  ctx.drawImage(sheet.canvas, f.x, f.y, f.w, f.h, bx * zoom, by * zoom, f.w * zoom, f.h * zoom);
  // the sweep: his px in its rows, white, as the game lays them
  const sweep = s && sweepOf(s.sweep);
  if (sweep) {
    const [r0, r1] = sweepReach(sweep, frame, f.h);
    const his = shapeOf(sheet.pixels, f, s);
    ctx.globalAlpha = sweep.alpha;
    ctx.fillStyle = "#ffffff";
    for (let y = r0; y < r1; y++) for (let x = 0; x < f.w; x++) if (his(x, y) && sweepLights(sweep, frame, f.h, x, y)) ctx.fillRect((bx + x) * zoom, (by + y) * zoom, zoom, zoom);
    ctx.globalAlpha = 1;
  }
  markMiddles(ctx, centres, padX, padY, zoom);
  $("phase").textContent = `phase ${p + 1} / ${phases.length}`;
}

async function start(): Promise<void> {
  options("fighter", dataDirs("entities"), "goku");
  options("zoom", ["2", "3", "4", "5", "6", "8"], "4");
  $("said").textContent = sessionStorage.getItem(SAID) ?? "";
  await Promise.all([loadFighter(), loadStyles()]);
  work();
  $("fighter").addEventListener("change", () => void loadFighter().then(() => (work(), remember())));
  for (const id of ["drawing", "anim", "style"]) $(id).addEventListener("change", () => {
    if (id === "style") buildPanel($("controls"), groups(), style() as unknown as Look, later, FOLDED);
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
