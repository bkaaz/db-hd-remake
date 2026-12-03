import { renderEffect, type Rendered } from "../apu/effect";
import { renderLine } from "../apu/line";
import { ROSTER, type FighterName } from "../rom/roster";

/**
 * A sample by its `sampleKey` (`sounds.ts`): a spoken line, or an effect —
 * with a fighter's voice loaded when the key names one. Apart from the page so
 * the worker that renders them (`samples.worker.ts`) imports no DOM.
 */
export function renderSample(rom: Uint8Array, key: string): Rendered {
  const [kind, id, fighter] = key.split(":");
  if (kind === "line") return renderLine(rom, Number(id));
  return renderEffect(rom, Number(id), fighter === undefined ? undefined : ROSTER.indexOf(fighter as FighterName));
}
