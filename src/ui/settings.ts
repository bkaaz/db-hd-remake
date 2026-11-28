import { onClick } from "./controls";

/**
 * The settings panel, in player two's column under his readout as the rush
 * is in player one's: what is set once and tuned, in tabs. What
 * it holds is its caller's; this owns the frame, the tabs and which one is
 * open. Open and shut is the `settings` switch (P), open unless shut.
 */

/** One tab: its controls, and whether anything in it differs from the code's. */
export interface Tab {
  name: string;
  controls: HTMLElement[];
  changed?: boolean;
  /** Puts the tab's numbers back to the code's; none, no button. */
  reset?: () => void;
  /** What of the tab differs from the code's, as a line for the clipboard; none, no button. */
  copy?: string;
}

export class SettingsPanel {
  private active = "";

  constructor(private readonly element: HTMLElement) {}

  /** The panel drawn, open or not, with `tabs`. */
  show(open: boolean, tabs: Tab[]): void {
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
        this.show(true, tabs);
      });
      names.append(button);
    }
    const body = div("body");
    body.append(...tab.controls);
    const foot = div("foot");
    if (tab.reset) foot.append(button("back to the code's", tab.reset));
    if (tab.copy !== undefined) foot.append(copyButton(tab.copy));
    this.element.replaceChildren(names, body, ...(foot.childElementCount ? [foot] : []));
  }
}

function div(className: string): HTMLElement {
  const element = document.createElement("div");
  element.className = className;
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
