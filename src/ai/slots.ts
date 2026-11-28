import { readData } from "../data/files";
import type { AiSetup } from "./brain";
import { Script } from "./script";

/**
 * The AI tab's script slots (`data/ai-scripts.json`): each a name, the
 * weights it plays its reactions with over the tab's, and a script for
 * either side. Claude writes them for a check; the owner picks one to
 * watch it (owner, 2026-11-28). `auto` — no slot — is the AI's own choosing.
 */
export interface Slot {
  name: string;
  setup?: Partial<Omit<AiSetup, "seed">>;
  p1?: (string | number)[];
  p2?: (string | number)[];
}

/** Every slot, in the file's order: slot 1 is the first. */
export async function loadSlots(): Promise<Slot[]> {
  return (await readData<{ scripts?: Slot[] }>("ai-scripts.json"))?.scripts ?? [];
}

/** Slot `n`'s scripts for either side, read — or what is wrong with them. */
export function scriptsOf(slots: Slot[], n: number): { slot: Slot; p1: Script | null; p2: Script | null } | string {
  const slot = slots[n - 1];
  if (!slot) return `there is no AI script ${n}`;
  const read = (steps?: (string | number)[]) => (steps ? Script.from(steps) : null);
  const [p1, p2] = [read(slot.p1), read(slot.p2)];
  if (typeof p1 === "string") return `AI script ${n}, p1: ${p1}`;
  if (typeof p2 === "string") return `AI script ${n}, p2: ${p2}`;
  return { slot, p1, p2 };
}
