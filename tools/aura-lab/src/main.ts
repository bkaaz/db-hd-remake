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
import { buildPanel, type Group, type Look } from "../../fx-lab/src/controls";
import { groupsFor } from "./groups";

const FILE = "/data/fx/auras.json";
const SAID = "aura-lab.said";
const FOLDED = "aura-lab.folded";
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
/** The sections for the style picked, by its mode. */
const groups = (): Group[] => groupsFor(style());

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
  buildPanel($("controls"), groups(), style() as unknown as Look, later, FOLDED);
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
  // the middles, marked over him: a dark disc each, to be seen on his px, ringed in its kind's colour
  for (const { at: [cx, cy], upOnly, added } of centres) {
    // up only, near his feet: cyan; added for a thin part or a far end of him: orange
    const colour = upOnly ? "#00e0ff" : added ? "#ff9000" : "#ff00ff";
    const x = (cx + padX) * zoom, y = (cy + padY) * zoom;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(10, 10, 20, 0.75)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, 2 * Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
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
