/**
 * The list of one kind of file across every pack, under each pack's licence.
 *
 * Built for auditioning at speed: ↑/↓ move and play at once, Space plays
 * again, S marks the file for the shortlist. A pack's header shows its
 * licence first, so a file is never heard without it.
 */

import type { Asset, AssetKind, Pack } from "./catalog";
import type { Shortlist } from "./shortlist";

export interface ListFilter {
  kind: AssetKind;
  text: string;
  shortlistOnly: boolean;
  /** Only these `pack/path`s; empty for all. */
  keys: string[];
}

export const keyOf = (a: Asset): string => `${a.pack}/${a.path}`;

export class AssetList {
  private shown: Asset[] = [];
  private at = -1;

  constructor(
    private root: HTMLElement,
    private packs: Pack[],
    private shortlist: Shortlist,
    private onPick: (asset: Asset, pack: Pack) => void,
  ) {}

  render(filter: ListFilter): void {
    const words = filter.text.toLowerCase().split(/\s+/).filter(Boolean);
    const match = (a: Asset) => {
      const key = keyOf(a).toLowerCase();
      return (
        words.every((w) => key.includes(w)) &&
        (!filter.shortlistOnly || this.shortlist.has(keyOf(a))) &&
        (filter.keys.length === 0 || filter.keys.includes(keyOf(a)))
      );
    };

    this.root.replaceChildren();
    this.shown = [];
    this.at = -1;
    for (const pack of this.packs) {
      const assets = (filter.kind === "sound" ? pack.sounds : pack.images).filter(match);
      if (assets.length === 0) continue;
      this.root.append(packHeader(pack, assets.length));
      for (const a of assets) this.root.append(this.row(a, this.shown.push(a) - 1));
    }
    if (this.shown.length === 0) this.root.append(note("nothing matches"));
  }

  /** ↑/↓ by `step`; picks (and so plays) the file moved to. */
  move(step: number): void {
    if (this.shown.length === 0) return;
    this.select(Math.min(this.shown.length - 1, Math.max(0, this.at + step)));
  }

  /** Picks the file of that `pack/path` if it is listed; false if not. */
  selectKey(key: string): boolean {
    const i = this.shown.findIndex((a) => keyOf(a) === key);
    if (i >= 0) this.select(i);
    return i >= 0;
  }

  replay(): void {
    if (this.at >= 0) this.select(this.at);
  }

  toggleMark(): void {
    const a = this.shown[this.at];
    if (!a) return;
    this.shortlist.toggle(keyOf(a));
    this.rowAt(this.at)?.classList.toggle("marked", this.shortlist.has(keyOf(a)));
  }

  private select(i: number): void {
    this.rowAt(this.at)?.classList.remove("current");
    this.at = i;
    const row = this.rowAt(i);
    row?.classList.add("current");
    row?.scrollIntoView({ block: "nearest" });
    const a = this.shown[i];
    this.onPick(a, this.packs.find((p) => p.id === a.pack)!);
  }

  private rowAt(i: number): HTMLElement | null {
    return this.root.querySelector(`[data-i="${i}"]`);
  }

  private row(a: Asset, i: number): HTMLElement {
    const row = document.createElement("div");
    row.className = "row";
    row.dataset.i = String(i);
    row.classList.toggle("marked", this.shortlist.has(keyOf(a)));
    row.textContent = a.path;
    row.title = keyOf(a);
    row.addEventListener("click", () => this.select(i));
    return row;
  }
}

function packHeader(pack: Pack, count: number): HTMLElement {
  const h = document.createElement("div");
  h.className = "pack";
  const licence = pack.source.licence ?? "no SOURCE.txt";
  h.innerHTML = `<span class="lic"></span> <b></b> <span class="muted"></span>`;
  h.querySelector(".lic")!.textContent = licence;
  h.querySelector("b")!.textContent = pack.source.title ?? pack.id;
  h.querySelector(".muted")!.textContent = `${pack.source.author ?? "?"} · ${count}`;
  h.classList.toggle("unknown", !pack.source.licence);
  return h;
}

function note(text: string): HTMLElement {
  const n = document.createElement("div");
  n.className = "muted";
  n.textContent = text;
  return n;
}
