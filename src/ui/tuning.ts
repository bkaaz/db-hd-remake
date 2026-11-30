import type { DebugRequest } from "../scene";
import { COUNTER_TUNING } from "../combat/counterWindow";
import { KI_PER_RUSH, KI_REGEN } from "../combat/kiGain";
import { FATIGUE_TUNING } from "../combat/fatigue";
import { SCALING_TUNING } from "../combat/scaling";
import { FLASH_HOLD } from "../combat/superFlash";
import type { Range } from "./controls";

/**
 * The rules of the fight the settings panel tunes, each beside the value
 * the code plays when nobody asks. A tuned number is a parameter of the
 * address (`scene.ts`), so a reload keeps it and a recording names it; one
 * set back to its standing value leaves the address. Settled, the copied line
 * is what goes back into the code — the standing value stays the code's, in
 * the module that uses it; this file only reads it.
 */

/** The request's numbers this panel tunes. */
export type Tuned = "hitstop" | "kiregen" | "kirush" | "cwin" | "ctimed" | "creact" | "cpause" | "cslow" | "fhit" | "fblock" | "fdrain" | "fquiet" | "ftire" | "ftirereact" | "sstep" | "sfloor" | "spaid" | "sstun" | "sflash";

/** One number: the part of the rules it is in, what it is called, what it is unless asked. */
export interface Tunable {
  key: Tuned;
  section: Section;
  label: string;
  standing: number;
  range: Range;
}

/** The parts of the rules, in the order the tab shows them. */
export const SECTIONS = ["tempo", "ki", "counter", "fatigue", "scaling"] as const;
export type Section = (typeof SECTIONS)[number];

export const TUNABLES: readonly Tunable[] = [
  { key: "hitstop", section: "tempo", label: "hitstop ×", standing: 1, range: { min: 0, max: 2, step: 0.05 } },
  { key: "sflash", section: "tempo", label: "special in a combo holds %", standing: FLASH_HOLD, range: { min: 0, max: 100, step: 5 } },
  { key: "kiregen", section: "ki", label: "regen / s", standing: KI_REGEN, range: { min: 0, max: 600, step: 0.5 } },
  { key: "kirush", section: "ki", label: "per whole rush", standing: KI_PER_RUSH, range: { min: 0, max: 60, step: 1 } },
  { key: "cwin", section: "counter", label: "window, guard towards", standing: COUNTER_TUNING.neutral, range: { min: 0, max: 60, step: 1 } },
  { key: "ctimed", section: "counter", label: "window, guard alone", standing: COUNTER_TUNING.timed, range: { min: 0, max: 60, step: 1 } },
  { key: "creact", section: "counter", label: "window, reeling", standing: COUNTER_TUNING.reaction, range: { min: 0, max: 60, step: 1 } },
  { key: "cpause", section: "counter", label: "pause, dimmed", standing: COUNTER_TUNING.pause, range: { min: 0, max: 60, step: 1 } },
  { key: "cslow", section: "counter", label: "slowed, 1 frame in", standing: COUNTER_TUNING.slow, range: { min: 1, max: 4, step: 1 } },
  { key: "fhit", section: "fatigue", label: "per whole rush taken", standing: FATIGUE_TUNING.perRush, range: { min: 0, max: 60, step: 1 } },
  { key: "fblock", section: "fatigue", label: "per blow blocked", standing: FATIGUE_TUNING.perBlock, range: { min: 0, max: 60, step: 1 } },
  { key: "fdrain", section: "fatigue", label: "wears off / s", standing: FATIGUE_TUNING.drain, range: { min: 0, max: 60, step: 1 } },
  { key: "fquiet", section: "fatigue", label: "after quiet, s", standing: FATIGUE_TUNING.quiet, range: { min: 0, max: 60, step: 1 } },
  { key: "ftire", section: "fatigue", label: "per counter", standing: COUNTER_TUNING.tireNeutral, range: { min: 0, max: 60, step: 1 } },
  { key: "ftirereact", section: "fatigue", label: "per counter, reeling", standing: COUNTER_TUNING.tireReaction, range: { min: 0, max: 60, step: 1 } },
  { key: "sstep", section: "scaling", label: "% off a blow", standing: SCALING_TUNING.step, range: { min: 0, max: 30, step: 1 } },
  { key: "sfloor", section: "scaling", label: "damage floor %", standing: SCALING_TUNING.floor, range: { min: 0, max: 100, step: 1 } },
  { key: "spaid", section: "scaling", label: "paid blow's floor %", standing: SCALING_TUNING.paidFloor, range: { min: 0, max: 100, step: 1 } },
  { key: "sstun", section: "scaling", label: "hitstun floor %", standing: SCALING_TUNING.hitstunFloor, range: { min: 0, max: 100, step: 1 } },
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

/** `r` with every number back to the code's. */
export function standingAll(r: DebugRequest): DebugRequest {
  return TUNABLES.reduce((to, t) => retune(to, t, t.standing), r);
}

/** Whether any number is not the code's. */
export const anyTuned = (r: DebugRequest): boolean => TUNABLES.some((t) => r[t.key] !== undefined);

/** The numbers that differ from the code's, as one line to paste: `cwin=12 kiregen=1`, or `standing` when none. */
export function tuningLine(r: DebugRequest): string {
  const changed = TUNABLES.filter((t) => r[t.key] !== undefined).map((t) => `${t.key}=${r[t.key]}`);
  return changed.length ? changed.join(" ") : "standing";
}
