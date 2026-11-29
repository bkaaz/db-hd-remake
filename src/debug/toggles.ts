/**
 * The debug switches — the boxes, the state readout, the hitstun bar, autoplay (the dummy and
 * the AI moving or holding still, `debug/control.ts`), the intro, the KO, a sender's journeys, the recording and the settings panel — in one place, so that a key and the panel's switch
 * are two ways of flipping the same value and each sees what the other did.
 * All but the recording and the journeys are remembered across a reload: a
 * reload would start a recording unasked (owner, ADR 0008), and the journeys
 * are off for good.
 */

export type Toggle = "boxes" | "readout" | "hitstun" | "autoplay" | "intro" | "ko" | "journeys" | "recording" | "settings";

/** Under this key in localStorage, as JSON. */
export const REMEMBERED_TOGGLES = "db-hd-remake.toggles";

const REMEMBERED: readonly Toggle[] = ["boxes", "readout", "hitstun", "autoplay", "intro", "ko", "settings"];
/**
 * The settings open: who fights is in them (owner). **The journeys off, and
 * no switch or key for them** (owner, 2026-11-28): a sender only knocks him
 * down, its way to another arena closed wherever he stands
 * (`scenes/debug.ts`). To have them back, start them on, remember them, and
 * give them a switch again (`ui/switches.ts`) and a key (`input/keyboard.ts`).
 */
const START: Record<Toggle, boolean> = { boxes: true, readout: true, hitstun: false, autoplay: false, intro: false, ko: false, journeys: false, recording: false, settings: true };

/** What `Toggles` needs of localStorage, so a test can hand it a map. */
export type Memory = Pick<Storage, "getItem" | "setItem">;

export class Toggles {
  private readonly values: Record<Toggle, boolean> = { ...START };
  private readonly listeners: ((toggle: Toggle) => void)[] = [];

  constructor(private readonly memory: Memory | null) {
    const kept = readKept(memory?.getItem(REMEMBERED_TOGGLES) ?? null);
    for (const t of REMEMBERED) if (typeof kept[t] === "boolean") this.values[t] = kept[t];
  }

  get(toggle: Toggle): boolean {
    return this.values[toggle];
  }

  set(toggle: Toggle, on: boolean): void {
    if (this.values[toggle] === on) return;
    this.values[toggle] = on;
    this.changed(toggle);
  }

  flip(toggle: Toggle): void {
    this.set(toggle, !this.values[toggle]);
  }

  /** Called after every change, from a key or from the panel. */
  onChange(listen: (toggle: Toggle) => void): void {
    this.listeners.push(listen);
  }

  private changed(toggle: Toggle): void {
    if (REMEMBERED.includes(toggle))
      this.memory?.setItem(REMEMBERED_TOGGLES, JSON.stringify(Object.fromEntries(REMEMBERED.map((t) => [t, this.values[t]]))));
    for (const listen of this.listeners) listen(toggle);
  }
}

/** What was kept, or nothing when it does not read — a switch is not worth an error. */
function readKept(text: string | null): Partial<Record<Toggle, unknown>> {
  try {
    const kept: unknown = JSON.parse(text ?? "{}");
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {};
  }
}
