import type { StatesFile } from "../entity/states";
import { CLOSE, ENDERS, PLAIN, RUSH, ruleType, SLOTS, type Pick, type Picks, type Slot } from "./rushSlots";

/**
 * A rush's picks as people and addresses spell them: `A1`–`A6` for Attack's
 * line, `A1c` for A1 thrown close, `S0` for Smash alone, `S1`–`S3` for Smash
 * with a direction off each depth —
 * `A1=m90,A1c=b_knee,A2=m92,S1=m93:knockback`
 * in the scene's address, a line of the same words to hand over.
 */

/** `A1` for rush_1, `A1c` for its close one, `S0` for Smash alone, `S2` for smash_2. */
export function labelOf(slot: Slot): string {
  if (slot === CLOSE) return "A1c";
  if (slot === PLAIN) return "S0";
  const at = RUSH.indexOf(slot as (typeof RUSH)[number]);
  return at >= 0 ? `A${at + 1}` : `S${ENDERS.indexOf(slot as (typeof ENDERS)[number]) + 1}`;
}

const SLOT_OF = new Map(SLOTS.map((s) => [labelOf(s), s]));

/**
 * What the rush in `file` plays now — rush_1, A1c if a way leads in, each slot
 * a cancel leads to — and how each is taken there, where that is not the
 * rule's: a type the rule gave is no pick, or the last blow's knockback would
 * stay with A4 once an A5 is picked.
 */
export function picksOf(file: StatesFile): Picks {
  const picks: Picks = {};
  const into = Object.values(file.states).some((d) => (d.transitions ?? []).some((t) => t.to === CLOSE));
  const reached = new Set<string>(["rush_1", ...(into ? [CLOSE] : [])]);
  // Smash alone is his wherever he has one: no cancel needs to lead to it
  if (file.states[PLAIN]) picks[PLAIN] = { anim: file.states[PLAIN].anim };
  for (const slot of SLOTS) {
    const def = file.states[slot];
    if (slot === PLAIN || !def || !reached.has(slot)) continue;
    const at = slot === CLOSE ? 0 : RUSH.indexOf(slot as (typeof RUSH)[number]);
    const next = RUSH[at + 1];
    const last = at >= 0 && !(def.transitions ?? []).some((t) => t.to === next && [t.when].flat().includes("cancelable"));
    const own = def.type !== undefined && def.type !== ruleType(slot, last);
    picks[slot] = { anim: def.anim, ...(own && { type: def.type }) };
    for (const t of def.transitions ?? []) if ([t.when].flat().includes("cancelable")) reached.add(t.to);
  }
  return picks;
}

/** The picks as the address carries them. */
export function writePicks(picks: Picks): string {
  return SLOTS.filter((s) => picks[s])
    .map((s) => `${labelOf(s)}=${picks[s]!.anim}${picks[s]!.type ? `:${picks[s]!.type}` : ""}`)
    .join(",");
}

/** `A1=m90,S1=m93:knockback` read back, against his animations and the hit types — or why not. */
export function readPicks(text: string, anims: Record<string, unknown>, types: Record<string, unknown>): Picks | string {
  const picks: Picks = {};
  for (const part of text.split(",")) {
    const [label, what = ""] = part.split("=");
    const [anim, type] = what.split(":");
    const slot = SLOT_OF.get(label);
    if (!slot) return `rush: no slot "${label}" — A1–A6, S0–S3`;
    if (!(anim in anims)) return `rush: no animation ${anim}`;
    if (type !== undefined && !(type in types)) return `rush: no hit type ${type}`;
    picks[slot] = { anim, ...(type !== undefined && { type }) } satisfies Pick;
  }
  return picks;
}

/** The line the panel offers to copy, naming what each slot holds, and the tempo where it is not his own. */
export function picksLine(fighter: string, picks: Picks, tempo = 1): string {
  const said = SLOTS.filter((s) => picks[s]).map((s) => `${labelOf(s)} ${picks[s]!.anim}${picks[s]!.type ? ` ${picks[s]!.type}` : ""}`);
  return `${fighter}: ${said.join(", ")}${tempo === 1 ? "" : ` · tempo ${Math.round(tempo * 100)}%`}`;
}
