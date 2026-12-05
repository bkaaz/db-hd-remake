import { withHitTypes } from "../combat/hitTypes";
import { REACH_FOE, type ReachAnim, type Side } from "../combat/rushReach";
import type { StatesFile } from "../entity/states";
import { readData } from "./files";

/**
 * The fighter a rush tried in the browser steps in to reach, read as the game
 * reads data — so the panel's rush is the one `npm run states` composes.
 * None where his files are missing: the rush then measures against himself.
 */
export async function readReachFoe(): Promise<Side | undefined> {
  const [states, anims] = await Promise.all([
    readData<StatesFile>(`entities/${REACH_FOE}/states.json`),
    readData<Record<string, ReachAnim>>(`entities/${REACH_FOE}/animations.json`),
  ]);
  return states && anims ? { states: withHitTypes(states), anims } : undefined;
}
