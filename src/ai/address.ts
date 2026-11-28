import type { DebugRequest } from "../scene";
import { AI_STANDING, type AiSetup } from "./brain";

/**
 * The AI's setup in the address, as the balance tab's numbers are
 * (`ui/tuning.ts`): a reload keeps it, a recording names it, and one copied
 * line hands a whole run over — the seed with whatever else was asked. A
 * number back at its standing value leaves the address.
 */

/** The request's keys for the AI, beside the setup's field each stands for. */
export const AI_KEYS = { aiseed: "seed", aireact: "reaction", aiatk: "aggression", aidef: "defence", aictr: "counters", aichase: "chase", aisp: "specials", aicombo: "combos" } as const;
export type AiKey = keyof typeof AI_KEYS;

/** Each key's greatest value: frames for the reaction, a seed's five digits, a weight's 100. */
export const AI_MAX: Record<AiKey, number> = { aiseed: 99999, aireact: 60, aiatk: 100, aidef: 100, aictr: 100, aichase: 100, aisp: 100, aicombo: 100 };

/** What the AI plays with for `r`: what it asks, the standing setup where not. */
export function aiSetupOf(r: DebugRequest): AiSetup {
  const setup = { ...AI_STANDING };
  for (const [key, field] of Object.entries(AI_KEYS) as [AiKey, keyof AiSetup][]) setup[field] = r[key] ?? setup[field];
  return setup;
}

/** `r` with `key` at `value`: out of the address at its standing value. */
export function reAi(r: DebugRequest, key: AiKey, value: number): DebugRequest {
  const copy = { ...r };
  if (value === AI_STANDING[AI_KEYS[key]]) delete copy[key];
  else copy[key] = value;
  return copy;
}

/** `r` with every AI number but the seed back to the standing ones. */
export function aiStanding(r: DebugRequest): DebugRequest {
  return (Object.keys(AI_KEYS) as AiKey[]).filter((k) => k !== "aiseed").reduce((to, k) => reAi(to, k, AI_STANDING[AI_KEYS[k]]), r);
}

/** The line to hand over: the seed always, then what differs — `aiseed=7 aidef=80`. */
export function aiLine(r: DebugRequest): string {
  const setup = aiSetupOf(r);
  return (Object.keys(AI_KEYS) as AiKey[]).filter((k) => k === "aiseed" || r[k] !== undefined).map((k) => `${k}=${setup[AI_KEYS[k]]}`).join(" ");
}
