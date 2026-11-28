/**
 * A debug mode: one written-down setup for the debug scene, picked by number
 * from `data/debug.json` with `?scene=debug&mode=N`.
 *
 * **A mode is a list of differences, not a description of the world.** A key it
 * does not mention keeps whatever the scene does by default, which is what makes
 * a new mode three lines instead of a copy of the last one — and what stops the
 * file from having to be updated every time the scene gains a knob.
 *
 * Numbered rather than named, at the owner's call:
 * a number is one character to change in the address bar, and a dummy that does
 * "light, light, pause, jump in, light" has no honest name. The cost — a number
 * meaning nothing a week later — is paid by the recording printing the mode's
 * contents rather than its index, which also leaves mode 0 free to be the
 * everyday scratch setup that changes whenever it needs to.
 *
 * Pure apart from `loadMode`: the shape and the checking are testable in Node.
 */

import type { Script } from "./dummy";
import { readData } from "../data/files";

/** Where a fighter starts, as a fraction of the world: 0 its left wall, 1 its right. */
export interface Placement {
  at?: number;
}

export interface DebugMode {
  /** Claude's checks, not the owner's to play: reached by its address alone, never offered on the bar nor by `N` (owner, 2026-11-28). */
  hidden?: boolean;
  p1?: Placement & Script;
  /** The dummy: where it stands, and the timeline it plays — see ./dummy.ts. */
  p2?: Placement & Script;
}

/** What `data/debug.json` holds. */
export interface DebugModes {
  modes: DebugMode[];
}

/** Nothing said, nothing changed — what an absent file and an empty mode mean. */
export const NO_MODE: DebugMode = {};

/**
 * Pick mode `index` out of a parsed file, or say why not.
 *
 * Loud about a bad index, quiet about an absent file: asking for `mode=3` and
 * silently getting mode 0 would send you debugging the wrong setup, while
 * running with no file at all is just the scene as it has always been.
 */
export function modeAt(file: unknown, index: number): DebugMode | string {
  if (!Number.isInteger(index) || index < 0) return `mode "${index}" is not a mode number`;
  const modes = (file as DebugModes | null)?.modes;
  if (!Array.isArray(modes)) {
    return index === 0 ? NO_MODE : `mode ${index} — data/debug.json has no modes`;
  }
  if (index >= modes.length) {
    return `no mode ${index} — data/debug.json holds ${modes.length}`;
  }
  return check(modes[index], index);
}

/**
 * The one value worth checking, because it is the one that fails silently: a
 * fighter placed outside the stage is clamped on the first resize, so a typed
 * `9.5` would look like "the mode did nothing" rather than like a mistake.
 */
function check(mode: DebugMode, index: number): DebugMode | string {
  for (const side of ["p1", "p2"] as const) {
    const at = mode[side]?.at;
    if (at === undefined) continue;
    if (typeof at !== "number" || at < 0 || at > 1) {
      return `mode ${index}: ${side}.at must be between 0 and 1 — got ${at}`;
    }
  }
  return mode;
}

/** The modes offered to play — what the bar shows and `N` steps through: every one but the hidden. */
export function offered(file: unknown): number[] {
  const modes = (file as DebugModes | null)?.modes;
  return Array.isArray(modes) ? modes.flatMap((m, i) => (m?.hidden ? [] : [i])) : [];
}

/** The mode `N` steps to from `now`: the next offered, round to the first; from a hidden one, the first. */
export function nextOffered(list: number[], now: number): number | null {
  if (list.length === 0 || (list.length === 1 && list[0] === now)) return null;
  return list.find((i) => i > now) ?? list[0];
}

/** Read `data/debug.json` and pick a mode from it. */
export async function loadMode(index: number): Promise<{ mode: DebugMode; offered: number[] } | string> {
  const file = await readData<unknown>("debug.json");
  const mode = modeAt(file, index);
  return typeof mode === "string" ? mode : { mode, offered: offered(file) };
}
