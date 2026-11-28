import type { DebugRequest } from "../scene";

/**
 * Who plays each side of the debug scene (owner, 2026-11-28): the keyboard
 * and pad (`player`), the scripted dummy (`debug/dummy.ts`) or the AI
 * (`ai/brain.ts`), each with the script it plays — a dummy's timeline by
 * name, or an AI script by name, none being the AI's own choosing. The
 * autoplay switch (`T`) holds the dummy and the AI still: off, player one is
 * the keyboard's whatever he is set to, and player two stands.
 */

export const CONTROLS = ["player", "dummy", "ai"] as const;
export type Control = (typeof CONTROLS)[number];

/** One side as the request has it. */
export interface Side {
  control: Control;
  /** The script it plays, by name; none, the dummy's standing rotation or the AI's own choosing. */
  script?: string;
  /** Where it starts, 0 the world's left wall to 1 its right; none, where the fight puts it. */
  at?: number;
}

/** Who plays a side when the request does not say: player one the keyboard, player two the AI. */
const STANDING: Record<1 | 2, Control> = { 1: "player", 2: "ai" };

/** Side `n` of `r`. */
export function sideOf(r: DebugRequest, n: 1 | 2): Side {
  const [control, script, at] = n === 1 ? [r.c1, r.s1, r.at1] : [r.c2, r.s2, r.at2];
  return { control: control ?? STANDING[n], ...(script !== undefined && { script }), ...(at !== undefined && { at }) };
}

/** `r` with side `n` playing `control` and `script`: a control back at its standing one, and no script, leave the address. */
export function withSide(r: DebugRequest, n: 1 | 2, control: Control, script?: string): DebugRequest {
  const [c, s] = n === 1 ? (["c1", "s1"] as const) : (["c2", "s2"] as const);
  const copy = { ...r };
  delete copy[c];
  delete copy[s];
  if (control !== STANDING[n]) copy[c] = control;
  if (script !== undefined) copy[s] = script;
  return copy;
}

/** The two sides in a line for the recording's header: `p1 player · p2 ai "counter a chase" at 0.9`. */
export function sidesLine(r: DebugRequest): string {
  const one = (n: 1 | 2) => {
    const s = sideOf(r, n);
    return `p${n} ${s.control}${s.script !== undefined ? ` "${s.script}"` : ""}${s.at !== undefined ? ` at ${s.at}` : ""}`;
  };
  return `${one(1)} · ${one(2)}`;
}
