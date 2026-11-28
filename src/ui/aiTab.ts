import { aiLine, aiSetupOf, aiStanding, AI_KEYS, AI_MAX, reAi, type AiKey } from "../ai/address";
import { AI_STANDING } from "../ai/brain";
import { newSeed } from "../ai/random";
import type { DebugRequest, SceneRequest } from "../scene";
import { field, numberField, onClick } from "./controls";
import type { Tab } from "./settings";

/** What each number is called on the tab, in its order. */
const LABELS: [AiKey, string][] = [
  ["aireact", "reaction, frames"],
  ["aiatk", "aggression"],
  ["aidef", "defence"],
  ["aictr", "counters"],
  ["aichase", "chase"],
  ["aisp", "specials"],
];

/**
 * The AI tab: its seed — typed or pasted, or a new one — and how it plays,
 * each a field that hands `go` the request with it changed, so the fight
 * starts again on it. Copy hands the seed over with whatever differs.
 */
export function aiTab(r: DebugRequest, go: (request: SceneRequest) => void): Tab {
  const setup = aiSetupOf(r);
  const range = (key: AiKey) => ({ min: 0, max: AI_MAX[key], step: 1 });
  const fresh = document.createElement("button");
  fresh.textContent = "new";
  onClick(fresh, () => go(reAi(r, "aiseed", newSeed())));
  const seed = document.createElement("span");
  seed.append(numberField(setup.seed, AI_STANDING.seed, range("aiseed"), (v) => go(reAi(r, "aiseed", v))), fresh);
  const controls = [
    field("seed", seed),
    ...LABELS.map(([key, label]) => field(label, numberField(setup[AI_KEYS[key]], AI_STANDING[AI_KEYS[key]], range(key), (v) => go(reAi(r, key, v))))),
  ];
  const changed = LABELS.some(([key]) => r[key] !== undefined);
  return { name: "ai", controls, changed, reset: () => go(aiStanding(r)), copy: aiLine(r) };
}
