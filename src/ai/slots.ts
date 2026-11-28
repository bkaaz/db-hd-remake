import { readData } from "../data/files";
import type { AiSetup } from "./brain";
import { Script } from "./script";

/**
 * The AI's scripts (`data/ai-scripts.json`), each a name, the weights it
 * plays its reactions with over the AI tab's, and its steps — for whichever
 * side is set to play it (`debug/control.ts`). Claude writes them for a
 * check; the owner picks one to watch it (owner, 2026-11-28).
 */
export interface AiScriptDef {
  name: string;
  setup?: Partial<Omit<AiSetup, "seed">>;
  steps: (string | number)[];
}

/** Every AI script, in the file's order. */
export async function loadAiScripts(): Promise<AiScriptDef[]> {
  return (await readData<{ scripts?: AiScriptDef[] }>("ai-scripts.json"))?.scripts ?? [];
}

/** The script named `name`, read — or what is wrong with it. */
export function aiScriptNamed(scripts: AiScriptDef[], name: string): { def: AiScriptDef; script: Script } | string {
  const def = scripts.find((s) => s.name === name);
  if (!def) return `there is no AI script "${name}"`;
  const script = Script.from(def.steps);
  return typeof script === "string" ? `AI script "${name}": ${script}` : { def, script };
}
