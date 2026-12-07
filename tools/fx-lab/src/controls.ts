/**
 * The lab's controls over an effect's look, one builder for every effect:
 * each control names a field of the look's file by a dotted path
 * (`sphere.fill`) and is a slider, a choice, a switch or a colour.
 */

export type Look = Record<string, unknown>;

export type Control =
  | { path: string; label: string; min: number; max: number; step?: number }
  | { path: string; label: string; options: string[] }
  | { path: string; label: string; toggle: true }
  | { path: string; label: string; colour: true }
  /** Buttons moving every slider of `shift` by 1 at once, the gap between them kept. */
  | { label: string; shift: string[] };

/** A group of controls under one heading; `about`, what it owns, said under it in a panel. */
export interface Group {
  title: string;
  about?: string;
  controls: Control[];
}

export function read(look: Look, path: string): unknown {
  return path.split(".").reduce<unknown>((at, key) => (at as Look | undefined)?.[key], look);
}

export function write(look: Look, path: string, value: unknown): void {
  const keys = path.split(".");
  const last = keys.pop()!;
  // a group a preset lacks is made as it is set
  (keys.reduce<Look>((at, key) => ((at[key] ??= {}) as Look), look))[last] = value;
}

/** The controls into `box`, each changing `look` and calling `changed`. */
export function buildControls(box: HTMLElement, groups: Group[], look: Look, changed: () => void): void {
  box.replaceChildren();
  for (const { title, controls } of groups) {
    const row = document.createElement("div");
    row.className = "group";
    row.innerHTML = `<b>${title}</b>`;
    for (const c of controls) row.append(control(c, look, changed));
    box.append(row);
  }
}

/** The controls into `box` as a panel: each group a section that folds, its `about` under its heading, its controls one to a line; which are folded is kept across pages. */
export function buildPanel(box: HTMLElement, groups: Group[], look: Look, changed: () => void, keep: string): void {
  box.replaceChildren();
  const folded = new Set<string>(JSON.parse(localStorage.getItem(keep) ?? "[]"));
  for (const { title, about, controls } of groups) {
    const section = document.createElement("details");
    section.open = !folded.has(title);
    section.innerHTML = `<summary>${title}</summary>${about ? `<p class="about">${about}</p>` : ""}`;
    for (const c of controls) section.append(control(c, look, changed));
    section.addEventListener("toggle", () => {
      section.open ? folded.delete(title) : folded.add(title);
      localStorage.setItem(keep, JSON.stringify([...folded]));
    });
    box.append(section);
  }
}

function control(c: Control, look: Look, changed: () => void): HTMLElement {
  const el = document.createElement("label");
  if ("shift" in c) {
    el.innerHTML = `${c.label} <button type="button">−1</button> <button type="button">+1</button>`;
    el.querySelectorAll("button").forEach((b, k) =>
      b.addEventListener("click", (e) => {
        e.preventDefault();
        for (const path of c.shift) {
          write(look, path, Number(read(look, path) ?? 0) + (k === 0 ? -1 : 1));
          // the sliders of these fields show it
          const box = el.parentElement?.querySelector<HTMLLabelElement>(`label[data-path="${path}"]`);
          const v = String(read(look, path));
          box?.querySelector("input")?.setAttribute("value", v);
          if (box?.querySelector("input")) box.querySelector("input")!.value = v;
          if (box?.querySelector("output")) box.querySelector("output")!.textContent = v;
        }
        changed();
      }),
    );
    return el;
  }
  el.dataset.path = c.path;
  const value = read(look, c.path);
  const set = (v: unknown) => {
    write(look, c.path, v);
    changed();
  };
  if ("options" in c) {
    el.innerHTML = `${c.label} <select>${c.options.map((o) => `<option${o === value ? " selected" : ""}>${o}</option>`).join("")}</select>`;
    el.querySelector("select")!.addEventListener("change", (e) => set((e.target as HTMLSelectElement).value));
  } else if ("toggle" in c) {
    el.innerHTML = `<input type="checkbox"${value ? " checked" : ""} /> ${c.label}`;
    el.querySelector("input")!.addEventListener("change", (e) => set((e.target as HTMLInputElement).checked));
  } else if ("colour" in c) {
    el.innerHTML = `${c.label} <input type="color" value="${value}" />`;
    el.querySelector("input")!.addEventListener("input", (e) => set((e.target as HTMLInputElement).value));
  } else {
    // a field the look leaves out: off until the slider is moved
    el.innerHTML = `${c.label} <input type="range" min="${c.min}" max="${c.max}" step="${c.step ?? 1}" value="${value ?? c.min}" /> <output>${value ?? "off"}</output>`;
    el.querySelector("input")!.addEventListener("input", (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      el.querySelector("output")!.textContent = String(v);
      set(v);
    });
  }
  return el;
}
