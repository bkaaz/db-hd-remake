import { readData } from "../data/files";
import type { Script } from "./dummy";

/**
 * The dummy's timelines by name (`data/dummy-scripts.json`), Claude's to
 * write and rewrite for a check (owner, 2026-11-28); a side set to the
 * dummy plays the one it names (`debug/control.ts`).
 */
export interface DummyScriptDef extends Script {
  name: string;
}

export async function loadDummyScripts(): Promise<DummyScriptDef[]> {
  return (await readData<{ scripts?: DummyScriptDef[] }>("dummy-scripts.json"))?.scripts ?? [];
}
