/**
 * The lab's wiring: a shape of `src/fx/` drawn every frame onto a screen the
 * game's size, its look set by sliders kept in the URL — so a look worth
 * keeping is a link to hand over.
 */

import { drawFlare } from "../../../src/fx/flare";
import { launchAt } from "../../../src/fx/launch";
import { drawShot } from "../../../src/fx/shot";
import { STREAK_STYLES, type StreakStyle } from "../../../src/fx/streaks";
import { drawWave } from "../../../src/fx/wave";
import { paint, type Layer } from "./screen";

type Kind = "wave" | "shot";

/** Each kind's sliders: name, label, range, default. */
const SLIDERS: Record<Kind, [string, string, number, number, number][]> = {
  wave: [["length", "length", 20, 240, 200], ["body", "body (half)", 3, 40, 16], ["head", "head radius", 3, 50, 26]],
  shot: [["tail", "tail", 0, 240, 180], ["ball", "ball radius", 2, 30, 9]],
};
/** What moves inside and along either kind: streak and edge sliders, tenths where a value is a share. */
const MOTION: [string, string, number, number, number][] = [
  ["density", "streaks: how many %", 0, 100, 22],
  ["slen", "length", 1, 40, 12],
  ["speed", "speed (tenths of px/frame)", 0, 100, 25],
  ["dim", "darkness %", 0, 80, 32],
  ["edge", "edges: how far (tenths of px)", 0, 40, 10],
  ["every", "every n frames", 1, 30, 4],
];
/** The flare at the hands, the same for either kind. */
const FLARE: [string, string, number, number, number][] = [
  ["fhalf", "flare: height (half)", 4, 40, 20],
  ["fback", "rays: how far", 0, 80, 30],
  ["ffwd", "forward %", 0, 100, 40],
  ["frays", "how many", 0, 80, 24],
  ["fspeed", "speed (tenths)", 1, 60, 15],
  ["launch", "fire: frames", 6, 120, 30],
];

const FPS = 60;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screen = $<HTMLCanvasElement>("screen");
const params = new URLSearchParams(location.search);
let kind: Kind = params.get("kind") === "shot" ? "shot" : "wave";
let style = (STREAK_STYLES.includes(params.get("style") as StreakStyle) ? params.get("style") : "dash") as StreakStyle;
const values: Record<string, number> = {};
let frame = 0;
let playing = true;
let grownAt = -Infinity;

/** The sliders' look, shrunk to where the launch stands since `fire`. */
function look(): Record<string, number> {
  const l = launchAt(frame - grownAt, values.launch);
  const v: Record<string, number> = { ...values, flare: l.flare };
  if (kind === "wave") {
    // the head starts touching the hands from in front — one shape with the flare — and is carried out
    v.head *= l.size;
    v.body *= l.size;
    v.length = 2 * v.head + l.reach * Math.max(0, values.length - 2 * v.head);
  } else {
    v.ball *= l.size;
    v.tail = v.ball + l.reach * Math.max(0, values.tail - v.ball);
  }
  return v;
}

function layers(): Layer[] {
  const v = look();
  const streaks = { style, density: v.density / 100, length: v.slen, speed: v.speed / 10, dim: v.dim / 100 };
  const flicker = { amount: v.edge / 10, every: v.every };
  const body =
    kind === "wave"
      ? drawWave({ length: v.length, body: v.body, head: v.head, streaks, flicker }, frame)
      : drawShot({ tail: v.tail, ball: v.ball, streaks, flicker }, frame);
  const out: Layer[] = [{ picture: body.picture, at: body.hands }];
  if ($<HTMLInputElement>("flare").checked) {
    const f = drawFlare({ half: v.fhalf, back: v.fback, forward: v.ffwd / 100, rays: v.frays, speed: v.fspeed / 10, open: v.flare }, frame);
    out.push({ picture: f.picture, at: f.hands });
  }
  return out;
}

function render(): void {
  const zoom = Math.max(1, Number($<HTMLInputElement>("zoom").value) || 1);
  paint(screen, layers(), { zoom, bg: $<HTMLInputElement>("bg").value, figure: $<HTMLInputElement>("figure").checked });
}

function buildSliders(): void {
  const box = $("sliders");
  box.replaceChildren();
  const pick = document.createElement("label");
  pick.innerHTML = `streaks <select>${STREAK_STYLES.map((s) => `<option${s === style ? " selected" : ""}>${s}</option>`).join("")}</select>`;
  pick.querySelector("select")!.addEventListener("change", (e) => {
    style = (e.target as HTMLSelectElement).value as StreakStyle;
    remember();
  });
  for (const [name, label, min, max, def] of SLIDERS[kind]) slider(box, name, label, min, max, def);
  const motion = $("motion");
  motion.replaceChildren(pick);
  for (const [name, label, min, max, def] of MOTION) slider(motion, name, label, min, max, def);
  const flare = $("flare-sliders");
  flare.replaceChildren();
  for (const [name, label, min, max, def] of FLARE) slider(flare, name, label, min, max, def);
  document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => b.classList.toggle("active", b.dataset.kind === kind));
}

function slider(box: HTMLElement, name: string, label: string, min: number, max: number, def: number): void {
  values[name] ??= Number(params.get(name) ?? def);
  const el = document.createElement("label");
  el.innerHTML = `${label} <input type="range" min="${min}" max="${max}" value="${values[name]}" /> <output>${values[name]}</output>`;
  el.querySelector("input")!.addEventListener("input", (e) => {
    values[name] = Number((e.target as HTMLInputElement).value);
    el.querySelector("output")!.textContent = String(values[name]);
    remember();
  });
  box.append(el);
}

function remember(): void {
  const p = new URLSearchParams({ kind, style });
  for (const [name] of [...SLIDERS[kind], ...MOTION, ...FLARE]) p.set(name, String(values[name]));
  history.replaceState(null, "", `?${p}`);
}

document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) =>
  b.addEventListener("click", () => {
    kind = b.dataset.kind as Kind;
    // the shape's own sliders start over; the motion carries across
    for (const [name] of [...SLIDERS.wave, ...SLIDERS.shot]) delete values[name];
    buildSliders();
    remember();
  }),
);
$("play").addEventListener("click", () => {
  playing = !playing;
  $("play").textContent = playing ? "pause" : "play";
});
$("fire").addEventListener("click", () => (grownAt = frame));

buildSliders();
let last = performance.now();
const tick = (now: number) => {
  if (playing && now - last >= 1000 / FPS) {
    frame++;
    last = now;
  }
  render();
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
