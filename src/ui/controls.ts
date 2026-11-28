/**
 * The page's controls, as the browser draws them: a select for a list that
 * grows, a row of buttons for a few fixed choices, a field for a number to
 * tune, a lit button for a switch, and the recording's button. Their look is `page.css`.
 * Each hands the focus back once used — the game listens on the window, so its keys arrive anyway,
 * but a focused select would also step through its options on every arrow.
 */

/** A value and the text shown for it. */
export type Choice = [value: string, text: string];

/** A select of `options`, `value` picked. */
export function picker(value: string, options: Choice[], pick: (value: string) => void): HTMLSelectElement {
  const select = document.createElement("select");
  // a value the lists no longer hold (a fighter deleted) stays visible, so it can be picked away
  const all = options.some(([v]) => v === value) ? options : [...options, [value, `${value} (missing)`] as Choice];
  for (const [v, text] of all) select.append(new Option(text, v, false, v === value));
  select.addEventListener("change", () => {
    select.blur();
    pick(select.value);
  });
  return select;
}

/**
 * A few fixed choices as a row of buttons, `value` lit: all of them visible
 * and one click to pick, where a select would take two and hide the rest.
 */
export function segmented(value: string, options: Choice[], pick: (value: string) => void): HTMLElement {
  const row = document.createElement("span");
  row.className = "seg";
  for (const [v, text] of options) {
    const button = document.createElement("button");
    button.textContent = text;
    button.classList.toggle("on", v === value);
    onClick(button, () => pick(v));
    row.append(button);
  }
  return row;
}

/** Where a number may go, and by how much its arrows step it. */
export interface Range {
  min: number;
  max: number;
  step: number;
}

/**
 * A number to tune, marked while it is not `standing` — the value the code
 * plays when nobody asks. Taken on Enter or on leaving the field, kept within
 * `range`; the field keeps the focus while it is typed in, and the keyboard
 * reads no game keys from it (`input/keyboard.ts`).
 */
export function numberField(value: number, standing: number, range: Range, pick: (value: number) => void): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "number";
  Object.assign(input, { min: String(range.min), max: String(range.max), step: String(range.step), value: String(value) });
  input.classList.toggle("changed", value !== standing);
  input.title = `${standing} unless asked`;
  input.addEventListener("change", () => {
    const typed = Number(input.value);
    const to = input.value === "" || !Number.isFinite(typed) ? standing : clamp(typed, range);
    if (to !== value) pick(to);
    else input.value = String(value);
  });
  input.addEventListener("keydown", (e) => e.key === "Enter" && input.blur());
  return input;
}

/**
 * A number on a slider, its value beside it, marked while it is not
 * `standing`. The value follows the thumb; `pick` is handed it only once the
 * thumb is let go, since a pick here starts the fight again.
 */
export function slider(value: number, standing: number, range: Range, pick: (value: number) => void): HTMLElement {
  const element = document.createElement("span");
  element.className = "slider";
  element.classList.toggle("changed", value !== standing);
  const input = document.createElement("input");
  input.type = "range";
  Object.assign(input, { min: String(range.min), max: String(range.max), step: String(range.step), value: String(value) });
  input.title = `${standing} unless asked`;
  const shown = document.createElement("span");
  shown.className = "value";
  shown.textContent = String(value);
  input.addEventListener("input", () => (shown.textContent = input.value));
  input.addEventListener("change", () => {
    input.blur();
    if (Number(input.value) !== value) pick(Number(input.value));
  });
  element.append(input, shown);
  return element;
}

/** `n` within `range`. */
export function clamp(n: number, range: Range): number {
  return Math.min(range.max, Math.max(range.min, n));
}

/** A switch, lit when on, naming the key that flips it too. */
export function pill(key: string, label: string, on: boolean, flip: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.className = "pill";
  button.classList.toggle("on", on);
  const kbd = document.createElement("kbd");
  kbd.textContent = key;
  button.append(kbd, label);
  onClick(button, flip);
  return button;
}

/** A row of the bar above the game's screen. */
export function line(...children: HTMLElement[]): HTMLElement {
  const element = document.createElement("div");
  element.className = "line";
  element.append(...children);
  return element;
}

/** A control under its label. */
export function field(label: string, control: HTMLElement): HTMLElement {
  const element = document.createElement("span");
  element.className = "field";
  const name = document.createElement("span");
  name.className = "lbl";
  name.textContent = label;
  element.append(name, control);
  return element;
}

/** A click that hands the focus back, as every control here does. */
export function onClick(button: HTMLButtonElement, act: () => void): void {
  button.addEventListener("click", () => {
    button.blur();
    act();
  });
}

/**
 * Play and stop for the recording, with how long it has run: a recording is
 * a file being written, and a clock that runs says so — and that it is gone
 * with the page. One for the page's life, so a redrawn bar keeps its clock.
 */
export class RecordButton {
  readonly element = document.createElement("button");
  private since: number | null = null;

  constructor(
    private readonly key: string,
    press: () => void,
  ) {
    this.element.className = "record";
    onClick(this.element, press);
    setInterval(() => this.draw(), 1000);
    this.draw();
  }

  show(recording: boolean): void {
    if (recording && this.since === null) this.since = performance.now();
    if (!recording) this.since = null;
    this.draw();
  }

  private draw(): void {
    this.element.classList.toggle("on", this.since !== null);
    const kbd = document.createElement("kbd");
    kbd.textContent = this.key;
    this.element.replaceChildren(kbd, this.since === null ? "● rec" : `■ stop ${clock(performance.now() - this.since)}`);
  }
}

/** Milliseconds as minutes and seconds, `m:ss`. */
export function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
