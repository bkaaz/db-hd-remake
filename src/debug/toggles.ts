/**
 * The debug switches — the boxes, the state readout, who plays player two, the
 * intro, the KO, a sender's journeys, the recording and the settings panel — in one place, so that a key and the panel's switch
 * are two ways of flipping the same value and each sees what the other did.
 * All but the recording and the journeys are remembered across a reload: a
 * reload would start a recording unasked (owner, ADR 0008), and the journeys
 * are off for good.
 */

/** The switches that are on or off. */
export type Flag = "boxes" | "readout" | "intro" | "ko" | "journeys" | "recording" | "settings";
/** Every switch: the flags, and `opponent`, which steps through `OPPONENTS`. */
export type Toggle = Flag | "opponent";

/**
 * Who plays player two: nobody, the scripted dummy (`debug/dummy.ts`) or the AI
 * (`ai/`), in the order a press steps through them (owner, 2026-11-28).
 */
export const OPPONENTS = ["off", "dummy", "ai"] as const;
export type Opponent = (typeof OPPONENTS)[number];

/** Under this key in localStorage, as JSON. */
export const REMEMBERED_TOGGLES = "db-hd-remake.toggles";

const REMEMBERED: readonly Flag[] = ["boxes", "readout", "intro", "ko", "settings"];
/**
 * The settings open: who fights is in them (owner). **The journeys off, and
 * no switch or key for them** (owner, 2026-11-28): a sender only knocks him
 * down, its way to another arena closed wherever he stands
 * (`scenes/debug.ts`). To have them back, start them on, remember them, and
 * give them a switch again (`ui/switches.ts`) and a key (`input/keyboard.ts`).
 */
const START: Record<Flag, boolean> = { boxes: true, readout: true, intro: false, ko: false, journeys: false, recording: false, settings: true };

/** What `Toggles` needs of localStorage, so a test can hand it a map. */
export type Memory = Pick<Storage, "getItem" | "setItem">;

export class Toggles {
  private readonly values: Record<Flag, boolean> = { ...START };
  private who: Opponent = "off";
  private readonly listeners: ((toggle: Toggle) => void)[] = [];

  constructor(private readonly memory: Memory | null) {
    const kept = readKept(memory?.getItem(REMEMBERED_TOGGLES) ?? null);
    for (const t of REMEMBERED) if (typeof kept[t] === "boolean") this.values[t] = kept[t];
    if (OPPONENTS.includes(kept.opponent as Opponent)) this.who = kept.opponent as Opponent;
  }

  get(flag: Flag): boolean {
    return this.values[flag];
  }

  get opponent(): Opponent {
    return this.who;
  }

  set(flag: Flag, on: boolean): void {
    if (this.values[flag] === on) return;
    this.values[flag] = on;
    this.changed(flag);
  }

  setOpponent(who: Opponent): void {
    if (this.who === who) return;
    this.who = who;
    this.changed("opponent");
  }

  /** A flag turned over; the opponent stepped on to the next, after the last the first. */
  flip(toggle: Toggle): void {
    if (toggle === "opponent") this.setOpponent(OPPONENTS[(OPPONENTS.indexOf(this.who) + 1) % OPPONENTS.length]);
    else this.set(toggle, !this.values[toggle]);
  }

  /** Called after every change, from a key or from the panel. */
  onChange(listen: (toggle: Toggle) => void): void {
    this.listeners.push(listen);
  }

  private changed(toggle: Toggle): void {
    if (toggle === "opponent" || REMEMBERED.includes(toggle))
      this.memory?.setItem(REMEMBERED_TOGGLES, JSON.stringify({ ...Object.fromEntries(REMEMBERED.map((t) => [t, this.values[t]])), opponent: this.who }));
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
