import { onClick } from "./controls";

/**
 * The settings panel: what is set once and tuned, in tabs, over the page's
 * corner — the game stays in sight and plays on behind it, since tuning is
 * change, play, change. What it holds is its caller's; this owns the
 * frame, the tabs and which one is open. Open and shut is the `settings`
 * switch (P, and Escape shuts it: `input/keyboard.ts`).
 */

/** One tab: its controls, and whether anything in it differs from the code's. */
export interface Tab {
  name: string;
  controls: HTMLElement[];
  changed?: boolean;
  /** Puts the tab's numbers back to the code's; none, no button. */
  reset?: () => void;
}

export class SettingsPanel {
  private active = "";

  constructor(
    private readonly element: HTMLElement,
    private readonly close: () => void,
  ) {}

  /** The panel drawn, open or not, with `tabs` and a line `copy` hands the clipboard. */
  show(open: boolean, tabs: Tab[], copy: string): void {
    this.element.hidden = !open;
    if (!open) return this.element.replaceChildren();
    const tab = tabs.find((t) => t.name === this.active) ?? tabs[0];
    this.active = tab.name;
    const names = div("tabs");
    for (const t of tabs) {
      const button = document.createElement("button");
      button.textContent = t.name;
      button.classList.toggle("on", t === tab);
      button.classList.toggle("changed", !!t.changed);
      onClick(button, () => {
        this.active = t.name;
        this.show(true, tabs, copy);
      });
      names.append(button);
    }
    const shut = document.createElement("button");
    shut.className = "close";
    shut.textContent = "✕";
    shut.title = "close (Esc)";
    onClick(shut, this.close);
    const body = div("body");
    body.append(...tab.controls);
    const foot = div("foot");
    if (tab.reset) foot.append(button("back to the code's", tab.reset));
    foot.append(copyButton(copy));
    this.element.replaceChildren(row(names, shut), body, foot);
  }
}

function div(className: string): HTMLElement {
  const element = document.createElement("div");
  element.className = className;
  return element;
}

function row(...children: HTMLElement[]): HTMLElement {
  const element = div("head");
  element.append(...children);
  return element;
}

function button(text: string, act: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.textContent = text;
  onClick(element, act);
  return element;
}

/** What differs from the code, onto the clipboard, to paste to whoever puts it into the code; the line itself as its tooltip. */
function copyButton(line: string): HTMLButtonElement {
  const element = button("copy", () => {
    void navigator.clipboard.writeText(line).then(
      () => (element.textContent = "copied"),
      () => (element.textContent = "copy failed"),
    );
  });
  element.title = line;
  return element;
}
