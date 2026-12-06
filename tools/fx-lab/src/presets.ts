/**
 * An effect's ready-made looks to switch between (`data/fx/<name>-presets.json`):
 * each a whole look with a name and a line on what it tries, put on the
 * controls at once; saving one makes it the look the game draws.
 */

import type { Look } from "./controls";

export interface Preset {
  name: string;
  about: string;
  look: Look;
}

/** The effect's presets, or none where it has no file. */
export async function readPresets(effect: string): Promise<Preset[]> {
  const res = await fetch(`/data/fx/${effect}-presets.json`, { cache: "no-store" });
  if (!res.ok) return [];
  try {
    return ((await res.json()) as { presets: Preset[] }).presets;
  } catch {
    return [];
  }
}

/** The presets into the select `el`; `chosen` is called with the look of the one picked, a copy to change freely. */
export function showPresets(el: HTMLSelectElement, about: HTMLElement, presets: Preset[], chosen: (look: Look) => void): void {
  el.innerHTML = `<option value="">—</option>` + presets.map((p, i) => `<option value="${i}">${p.name}</option>`).join("");
  el.closest("label")!.hidden = presets.length === 0;
  el.addEventListener("change", () => {
    const p = presets[Number(el.value)];
    about.textContent = p?.about ?? "";
    if (p) chosen(structuredClone(p.look));
  });
}
