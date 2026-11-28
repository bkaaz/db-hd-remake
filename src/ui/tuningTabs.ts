import type { DebugRequest, SceneRequest } from "../scene";
import { field, numberField } from "./controls";
import type { Tab } from "./settings";
import { retune, standingTab, tabChanged, TUNABLES, tunedValue, type TuningTab } from "./tuning";

/** The tabs the tuned numbers are in, in the panel's order. */
const TABS: readonly TuningTab[] = ["tempo", "ki", "counter"];

/** A tab for each group of `tuning.ts`'s numbers, each a field that hands `go` the request with it changed. */
export function tuningTabs(r: DebugRequest, go: (request: SceneRequest) => void): Tab[] {
  return TABS.map((tab) => ({
    name: tab,
    controls: TUNABLES.filter((t) => t.tab === tab).map((t) => field(t.label, numberField(tunedValue(r, t), t.standing, t.range, (v) => go(retune(r, t, v))))),
    changed: tabChanged(r, tab),
    reset: () => go(standingTab(r, tab)),
  }));
}
