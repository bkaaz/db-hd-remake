import type { Toggle, Toggles } from "../debug/toggles";
import { keyFor, keySheet } from "../input/keyboard";
import { pill, RecordButton } from "./controls";
import type { Page } from "./page";

/**
 * The debug switches and the keys: every switch under the game's screen, the
 * recording on the right; the key sheet in the settings' keys tab. A key and a switch flip the same value
 * (`src/debug/toggles.ts`), so each redraws on either. Every key shown is
 * read from `input/keyboard.ts`, which is the only file that knows them.
 */

/** Under the game's screen, beside the recording. */
const SWITCHES: [Toggle, string][] = [
  ["settings", "settings"],
  ["intro", "intro"],
  ["ko", "KO"],
  // "CPU" on the bar (owner, 2026-11-28): the sides playing themselves, the AI's too
  ["autoplay", "CPU"],
  ["boxes", "boxes"],
  ["readout", "readout"],
  ["hitstun", "hitstun"],
];

export class SwitchBar {
  private readonly pills = document.createElement("span");
  private readonly record: RecordButton;

  constructor(
    page: Page,
    private readonly toggles: Toggles,
  ) {
    this.pills.className = "field";
    this.record = new RecordButton(keyFor("recording"), () => toggles.flip("recording"));
    this.record.show(toggles.get("recording"));
    toggles.onChange((toggle) => {
      if (toggle === "recording") this.record.show(toggles.get("recording"));
      else this.draw();
    });
    const spacer = document.createElement("span");
    spacer.className = "spacer";
    page.bar.append(this.pills, spacer, this.record.element);
    this.draw();
  }

  private draw(): void {
    this.pills.replaceChildren(...switchPills(this.toggles, SWITCHES));
  }
}

/** A lit button for each of `switches`, naming its key. */
export function switchPills(toggles: Toggles, switches: [Toggle, string][]): HTMLButtonElement[] {
  return switches.map(([toggle, label]) => pill(keyFor(toggle), label, toggles.get(toggle), () => toggles.flip(toggle)));
}

/** The keys: a list read once and then only looked up. */
export function keyTable(): HTMLElement {
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  for (const [key, does] of keySheet()) {
    const kbd = document.createElement("kbd");
    kbd.textContent = key;
    const what = document.createElement("span");
    what.textContent = does;
    sheet.append(kbd, what);
  }
  return sheet;
}
