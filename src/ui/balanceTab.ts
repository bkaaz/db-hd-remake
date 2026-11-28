import type { DebugRequest, SceneRequest } from "../scene";
import { field, numberField } from "./controls";
import type { Tab } from "./settings";
import { anyTuned, retune, SECTIONS, standingAll, TUNABLES, tunedValue, tuningLine } from "./tuning";

/** The balance tab: each part of the rules under its name, each number a field that hands `go` the request with it changed. */
export function balanceTab(r: DebugRequest, go: (request: SceneRequest) => void): Tab {
  const controls = SECTIONS.flatMap((section) => [
    heading(section),
    ...TUNABLES.filter((t) => t.section === section).map((t) => field(t.label, numberField(tunedValue(r, t), t.standing, t.range, (v) => go(retune(r, t, v))))),
  ]);
  return { name: "balance", controls, changed: anyTuned(r), reset: () => go(standingAll(r)), copy: tuningLine(r) };
}

function heading(text: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "section";
  element.textContent = text;
  return element;
}
