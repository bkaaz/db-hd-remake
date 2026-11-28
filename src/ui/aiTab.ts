import { aiLine, aiSetupOf, aiStanding, AI_KEYS, AI_MAX, reAi, type AiKey } from "../ai/address";
import { AI_STANDING } from "../ai/brain";
import { newSeed } from "../ai/random";
import type { DebugRequest, SceneRequest } from "../scene";
import { field, numberField, onClick, picker, slider, type Choice } from "./controls";
import type { Tab } from "./settings";

/** What each weight is called on the tab, in its order: each on a slider. */
const WEIGHTS: [AiKey, string][] = [
  ["aiatk", "aggression"],
  ["aidef", "defence"],
  ["aictr", "counters"],
  ["aichase", "chase"],
  ["aisp", "specials"],
  ["aicombo", "combos"],
];

/**
 * The AI tab: what it plays — `auto`, its own choosing, or a script slot by
 * name (`ai/slots.ts`) — its seed, typed or pasted or a new one, and how it
 * plays, each a field that hands `go` the request with it changed, so the
 * fight starts again on it. Copy hands the seed over with whatever differs.
 */
export function aiTab(r: DebugRequest, go: (request: SceneRequest) => void, scripts: string[]): Tab {
  const setup = aiSetupOf(r);
  const range = (key: AiKey) => ({ min: 0, max: AI_MAX[key], step: 1 });
  const fresh = document.createElement("button");
  fresh.textContent = "new";
  onClick(fresh, () => go(reAi(r, "aiseed", newSeed())));
  const seed = document.createElement("span");
  seed.append(numberField(setup.seed, AI_STANDING.seed, range("aiseed"), (v) => go(reAi(r, "aiseed", v))), fresh);
  const slots: Choice[] = [["", "auto"], ...scripts.map((name, i): Choice => [String(i + 1), `${i + 1} ${name}`])];
  const { aiscript: _, ...rest } = r;
  const script = picker(r.aiscript === undefined ? "" : String(r.aiscript), slots, (v) => go(v ? { ...rest, aiscript: Number(v) } : rest));
  const controls = [
    field("plays", script),
    field("seed", seed),
    field("reaction, frames", numberField(setup.reaction, AI_STANDING.reaction, range("aireact"), (v) => go(reAi(r, "aireact", v)))),
    ...WEIGHTS.map(([key, label]) => field(label, slider(setup[AI_KEYS[key]], AI_STANDING[AI_KEYS[key]], { ...range(key), step: 5 }, (v) => go(reAi(r, key, v))))),
  ];
  const changed = (["aireact", ...WEIGHTS.map(([key]) => key)] as AiKey[]).some((key) => r[key] !== undefined);
  return { name: "ai", controls, changed, reset: () => go(aiStanding(r)), copy: aiLine(r) };
}
