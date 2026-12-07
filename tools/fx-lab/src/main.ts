/**
 * The lab's wiring: one effect fired over a still scene — an arena and
 * fighters in drawings picked by number — as often as wanted, slowed or a
 * frame at a time, its look set by the controls and saved to
 * `data/fx/<name>.json`. The scene and the point it goes off at are kept in
 * the address; the look only in its file.
 */

import { VIEW } from "../../../src/view";
import { BREAK } from "./breakEffect";
import { buildControls, type Look } from "./controls";
import type { Effect } from "./effect";
import { SHOT, WAVE } from "./energyEffect";
import { readPresets, showPresets } from "./presets";
import { figure, options, query, startPicks } from "./picks";
import { FLOOR, Scene } from "./scene";

const EFFECTS: Effect[] = [WAVE, SHOT, BREAK];
const SAID = "fx-lab.said";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const scene = new Scene();

let effect = EFFECTS.find((e) => e.name === params.get("fx")) ?? BREAK;
let look: Look = {};
let at: [number, number] | null = params.has("at") ? (params.get("at")!.split(",").map(Number) as [number, number]) : null;
let frame = 0;
let playing = true;
let owed = 0;

const value = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id).value;

/** Where it goes off: moved there, or where the effect puts itself by the first fighter. */
function point(): [number, number] {
  const one = figure(1);
  return at ?? effect.start(one?.x ?? VIEW.width / 2, FLOOR, one?.facing ?? 1, one && scene.body(one));
}

function remember(): void {
  const p = new URLSearchParams({ fx: effect.name });
  for (const [id, v] of [...query(), ["zoom", value("zoom")], ["speed", value("speed")]]) p.set(id, v);
  if (at) p.set("at", at.join(","));
  history.replaceState(null, "", `?${p}`);
}

async function loadLook(): Promise<void> {
  look = (await (await fetch(`/data/fx/${effect.name}.json`, { cache: "no-store" })).json()) as Look;
  buildControls($("controls"), effect.groups, look, () => undefined);
}

function fire(): void {
  frame = 0;
  owed = 0;
}

function render(): void {
  const zoom = Number(value("zoom")) || 3;
  const canvas = $<HTMLCanvasElement>("screen");
  canvas.width = VIEW.width * zoom;
  canvas.height = VIEW.height * zoom;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const shown = frame < effect.length(look);
  const white = shown && !!effect.white?.(look, frame);
  scene.drawBack(ctx, zoom, white ? "#ffffff" : "#0c0e1e", white);
  const dark = shown ? (effect.dark?.(look, frame) ?? 0) : 0;
  if (dark > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${dark})`;
    ctx.fillRect(0, 0, VIEW.width * zoom, VIEW.height * zoom);
  }
  const one = figure(1);
  const body = one && scene.body(one);
  if (shown) effect.drawUnder?.(ctx, zoom, look, frame, point(), one?.facing ?? 1, body);
  for (const f of [figure(1), figure(2)]) if (f) scene.drawFigure(ctx, zoom, f);
  if (shown) effect.draw(ctx, zoom, look, frame, point(), one?.facing ?? 1, body);
  const [x, y] = point();
  ctx.strokeStyle = "#ff00ff";
  ctx.strokeRect(x * zoom - 2, y * zoom - 2, 4, 4);
  $("frame").textContent = `frame ${frame} / ${effect.length(look)}`;
}

/** One game frame on: past the end it fires again when looping, or waits for `fire`. */
function advance(): void {
  if (frame < effect.length(look)) frame++;
  if (frame >= effect.length(look) && $<HTMLInputElement>("loop").checked) fire();
}

function wire(): void {
  for (const e of EFFECTS) {
    const b = document.createElement("button");
    b.textContent = e.label;
    b.classList.toggle("active", e === effect);
    // the page again with the other effect: its look is another file, read at the start
    b.addEventListener("click", () => {
      const p = new URLSearchParams(location.search);
      p.set("fx", e.name);
      p.delete("at");
      location.search = `?${p}`;
    });
    $("effects").append(b);
  }
  for (const id of ["zoom", "speed"]) $(id).addEventListener("change", remember);
  $("play").addEventListener("click", () => {
    playing = !playing;
    $("play").textContent = playing ? "pause" : "play";
  });
  $("step").addEventListener("click", () => {
    playing = false;
    $("play").textContent = "play";
    advance();
  });
  $("fire").addEventListener("click", fire);
  $("home").addEventListener("click", () => {
    at = null;
    remember();
  });
  $("revert").addEventListener("click", () => void loadLook());
  $("save").addEventListener("click", async () => {
    const res = await fetch("/api/fx", { method: "POST", body: JSON.stringify({ name: effect.name, data: look }) });
    const said = res.ok ? `saved to data/fx/${effect.name}.json at ${new Date().toLocaleTimeString()}` : `not saved: ${(await res.json()).error}`;
    sessionStorage.setItem(SAID, said);
    $("said").textContent = said;
  });
  // the point it goes off at, dragged
  const canvas = $<HTMLCanvasElement>("screen");
  const drag = (e: PointerEvent) => {
    if (!(e.buttons & 1)) return;
    const zoom = Number(value("zoom")) || 3;
    const r = canvas.getBoundingClientRect();
    at = [Math.round((e.clientX - r.left) / zoom), Math.round((e.clientY - r.top) / zoom)];
    remember();
  };
  canvas.addEventListener("pointerdown", drag);
  canvas.addEventListener("pointermove", drag);
  window.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const button = { Space: "play", ArrowRight: "step", KeyF: "fire" }[e.code];
    if (!button) return;
    $(button).click();
    e.preventDefault();
  });
}

async function start(): Promise<void> {
  options("zoom", ["2", "3", "4", "5", "6"], "4", params);
  options("speed", ["1", "0.5", "0.25", "0.125"], "1", params);
  $("said").textContent = sessionStorage.getItem(SAID) ?? "";
  wire();
  await Promise.all([startPicks(scene, params, remember), loadLook()]);
  showPresets($<HTMLSelectElement>("preset"), $("about"), await readPresets(effect.name), (preset) => {
    look = preset;
    buildControls($("controls"), effect.groups, look, () => undefined);
    fire();
  });
  remember();
  let last = performance.now();
  const tick = (now: number) => {
    if (playing) owed += ((now - last) / (1000 / 60)) * Number(value("speed"));
    last = now;
    while (owed >= 1) {
      owed--;
      advance();
    }
    render();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

void start();
