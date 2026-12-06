/**
 * The scene as picked on the page: the arena and its lighting, each fighter,
 * his drawing by number, where he stands and which way he faces — read from
 * the address at the start, and handed back to it by `query`.
 */

import { dataDirs, readData } from "../../../src/data/files";
import type { Figure, Scene } from "./scene";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const value = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id).value;
const IDS = ["arena", "time", "f1", "d1", "x1", "r1", "f2", "d2", "x2", "r2"];

/** `list` into the select `id`, the address's value picked or `fallback`. */
export function options(id: string, list: string[], fallback: string, params: URLSearchParams): void {
  const v = params.get(id) ?? fallback;
  $(id).innerHTML = list.map((o) => `<option${o === v ? " selected" : ""}>${o}</option>`).join("");
}

export function figure(n: 1 | 2): Figure | null {
  const fighter = value(`f${n}`);
  return fighter ? { fighter, frame: value(`d${n}`), x: Number(value(`x${n}`)), facing: value(`r${n}`) === "left" ? -1 : 1 } : null;
}

/** The picks as the address keeps them. */
export const query = (): [string, string][] => IDS.map((id) => [id, value(id)]);

async function pickFighter(scene: Scene, n: 1 | 2, drawing?: string): Promise<void> {
  const fighter = value(`f${n}`);
  if (fighter) await scene.load(fighter);
  const ids = fighter ? scene.framesOf(fighter) : [];
  const keep = drawing ?? value(`d${n}`);
  $(`d${n}`).innerHTML = ids.map((id) => `<option${id === keep ? " selected" : ""}>${id}</option>`).join("");
}

async function pickArena(scene: Scene, time?: string): Promise<void> {
  const name = value("arena");
  const times = name ? ((await readData<{ times: string[] }>(`arenas/${name}/arena.json`))?.times ?? []) : [];
  const keep = time ?? value("time");
  $("time").innerHTML = times.map((t) => `<option${t === keep ? " selected" : ""}>${t}</option>`).join("");
  await scene.setArena(name, value("time"));
}

/** The pickers filled from the address, the scene loaded, and `changed` called on every pick after. */
export async function startPicks(scene: Scene, params: URLSearchParams, changed: () => void): Promise<void> {
  const fighters = dataDirs("entities");
  options("arena", ["", ...dataDirs("arenas")], "tournament", params);
  for (const n of [1, 2] as const) {
    options(`f${n}`, [...(n === 2 ? [""] : []), ...fighters], n === 1 ? "goku" : "vegeta", params);
    $<HTMLInputElement>(`x${n}`).value = params.get(`x${n}`) ?? (n === 1 ? "110" : "160");
    options(`r${n}`, ["right", "left"], n === 1 ? "right" : "left", params);
  }
  $("arena").addEventListener("change", () => void pickArena(scene).then(changed));
  $("time").addEventListener("change", () => void scene.setArena(value("arena"), value("time")).then(changed));
  for (const n of [1, 2] as const) {
    $(`f${n}`).addEventListener("change", () => void pickFighter(scene, n).then(changed));
    for (const id of [`d${n}`, `x${n}`, `r${n}`]) $(id).addEventListener("change", changed);
  }
  await Promise.all([pickArena(scene, params.get("time") ?? "day"), pickFighter(scene, 1, params.get("d1") ?? "18_bare"), pickFighter(scene, 2, params.get("d2") ?? "0")]);
}
