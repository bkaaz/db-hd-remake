import type { DebugRequest } from "../scene";
import { COUNTER_LOCKOUT } from "../combat/counterWindow";
import type { Range } from "./controls";

/**
 * The numbers of the fight the settings panel tunes, each beside the value
 * the code plays when nobody asks. A tuned number is a parameter of the
 * address (`scene.ts`), so a reload keeps it and a recording names it; one
 * set back to its standing value leaves the address. Settled, the copied line
 * is what goes back into the code — the standing value stays the code's, in
 * the module that uses it; this file only reads it.
 */

/** The request's numbers this panel tunes. */
export type Tuned = "hitstop" | "kiregen" | "lockout";

/** One number: where it is shown, what it is called, what it is unless asked. */
export interface Tunable {
  key: Tuned;
  tab: TuningTab;
  label: string;
  standing: number;
  range: Range;
}

export type TuningTab = "tempo" | "ki" | "counter";

export const TUNABLES: readonly Tunable[] = [
  { key: "hitstop", tab: "tempo", label: "hitstop ×", standing: 1, range: { min: 0, max: 2, step: 0.05 } },
  { key: "kiregen", tab: "ki", label: "ki regen / s", standing: 0, range: { min: 0, max: 600, step: 0.5 } },
  { key: "lockout", tab: "counter", label: "lockout frames", standing: COUNTER_LOCKOUT, range: { min: 0, max: 120, step: 1 } },
];

/** What the fight plays for `t`: the request's, or the code's. */
export const tunedValue = (r: DebugRequest, t: Tunable): number => r[t.key] ?? t.standing;

/** `r` with `t` at `value`: out of the address when that is its standing value. */
export function retune(r: DebugRequest, t: Tunable, value: number): DebugRequest {
  const copy = { ...r };
  if (value === t.standing) delete copy[t.key];
  else copy[t.key] = value;
  return copy;
}

/** `r` with every number of `tab` back to the code's. */
export function standingTab(r: DebugRequest, tab: TuningTab): DebugRequest {
  return TUNABLES.filter((t) => t.tab === tab).reduce((to, t) => retune(to, t, t.standing), r);
}

/** Whether any number of `tab` is not the code's. */
export const tabChanged = (r: DebugRequest, tab: TuningTab): boolean => TUNABLES.some((t) => t.tab === tab && r[t.key] !== undefined);

/** The numbers that differ from the code's, as one line to paste: `lockout=8 kiregen=1`, or `standing` when none. */
export function tuningLine(r: DebugRequest): string {
  const changed = TUNABLES.filter((t) => r[t.key] !== undefined).map((t) => `${t.key}=${r[t.key]}`);
  return changed.length ? changed.join(" ") : "standing";
}
