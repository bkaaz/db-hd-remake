/**
 * The open-assets browser: wiring only. The candidates are whatever lies in
 * `raw/open-assets/` (gitignored), read through Vite's glob, so a pack
 * dropped there appears on the next reload with no server code. Dev only —
 * the build never lists this page, and the files never leave the sandbox.
 */

import { addressQuery, parseAddress } from "./address";
import { AssetList, keyOf, type ListFilter } from "./assetList";
import { buildCatalog, type Asset, type AssetKind, type Pack } from "./catalog";
import { SheetPlayer } from "./sheetPlayer";
import { Shortlist } from "./shortlist";

const ROOT = "/raw/open-assets";
const files = import.meta.glob("/raw/open-assets/**/*.{wav,WAV,ogg,OGG,mp3,MP3,flac,png,PNG,gif,GIF}", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;
const sources = import.meta.glob("/raw/open-assets/*/SOURCE.txt", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const num = (id: string) => Number($<HTMLInputElement>(id).value) || 0;

const packs = buildCatalog(ROOT, files, sources);
const shortlist = new Shortlist();
const audio = new window.Audio();
let kind: AssetKind = "sound";
/** A list handed over in the URL (`k`); kept until the page is opened without one. */
const address = parseAddress(location.search);

const sheet = new SheetPlayer(
  $<HTMLCanvasElement>("sheet"),
  $("stage"),
  () => ({
    zoom: Math.max(0, num("zoom")),
    frameW: num("frame-w"),
    frameH: num("frame-h"),
    fps: num("fps"),
    background: $<HTMLInputElement>("bg").value,
  }),
  (text) => ($("sheet-info").textContent = text),
);

const list = new AssetList($("list"), packs, shortlist, pick);

function pick(asset: Asset, pack: Pack): void {
  $("current").textContent = keyOf(asset);
  showSource(pack);
  const query = addressQuery({ asset: keyOf(asset), keys: address.keys, text: $<HTMLInputElement>("filter").value });
  history.replaceState(null, "", location.pathname + query);
  if (asset.kind === "sound") {
    audio.src = asset.url;
    audio.currentTime = 0;
    audio.volume = num("volume") / 100;
    // a page just opened from a link may not play before the first click
    audio.play().catch(() => ($("current").textContent = `${keyOf(asset)} — press Space to play`));
  } else {
    sheet.show(asset.url);
  }
}

function showSource(pack: Pack): void {
  const s = pack.source;
  const link = $<HTMLAnchorElement>("source-link");
  $("source-licence").textContent = s.licence ?? "no SOURCE.txt — origin unknown";
  $("source-author").textContent = s.author ?? "?";
  link.textContent = s.source ?? "";
  link.href = s.source ?? "#";
}

function filter(): ListFilter {
  return {
    kind,
    text: $<HTMLInputElement>("filter").value,
    shortlistOnly: $<HTMLInputElement>("shortlist-only").checked,
    keys: address.keys,
  };
}

function setKind(k: AssetKind): void {
  kind = k;
  document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => {
    b.classList.toggle("active", b.dataset.kind === k);
  });
  $("sheet-panel").hidden = k !== "image";
  list.render(filter());
}

document.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => {
  b.addEventListener("click", () => setKind(b.dataset.kind as AssetKind));
});
$("filter").addEventListener("input", () => list.render(filter()));
$("shortlist-only").addEventListener("change", () => list.render(filter()));
for (const id of ["zoom", "frame-w", "frame-h", "fps", "bg"]) {
  $(id).addEventListener("input", () => sheet.restart());
}
window.addEventListener("resize", () => sheet.restart());
$("frame-square").addEventListener("click", () => {
  const size = sheet.size();
  if (!size) return;
  $<HTMLInputElement>("frame-w").value = String(size.h);
  $<HTMLInputElement>("frame-h").value = String(size.h);
  sheet.restart();
});
$("copy").addEventListener("click", () => {
  void navigator.clipboard?.writeText(shortlist.text());
  $("copy").textContent = "copied";
  window.setTimeout(() => ($("copy").textContent = "copy shortlist"), 1200);
});

document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const actions: Record<string, () => void> = {
    ArrowDown: () => list.move(1),
    ArrowUp: () => list.move(-1),
    " ": () => list.replay(),
    s: () => list.toggleMark(),
  };
  const act = actions[e.key];
  if (act) {
    e.preventDefault();
    act();
  }
});

$("summary").textContent = `${packs.length} packs · ${packs.reduce((n, p) => n + p.sounds.length, 0)} sounds · ${packs.reduce((n, p) => n + p.images.length, 0)} images`;
$<HTMLInputElement>("filter").value = address.text;
const wanted = packs.flatMap((p) => [...p.sounds, ...p.images]).find((a) => keyOf(a) === address.asset);
setKind(wanted?.kind ?? (address.keys.some((k) => /\.(png|gif)$/i.test(k)) ? "image" : "sound"));
if (wanted) list.selectKey(keyOf(wanted));
if (address.keys.length > 0) {
  const all = document.createElement("a");
  all.href = location.pathname;
  all.textContent = "show all";
  $("summary").append(` · showing the ${address.keys.length} linked · `, all);
}
