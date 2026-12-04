/**
 * The candidate packs under `raw/open-assets/`, one directory each, grouped
 * from the flat path→url maps Vite's glob gives (ADR 0096).
 *
 * A pack's `SOURCE.txt` (`key: value` lines — title, author, licence, source)
 * is written by whoever downloaded it; a pack without one is shown as such
 * rather than hidden, because a file of unknown origin is exactly the one to
 * notice.
 */

export type AssetKind = "sound" | "image";

export interface Asset {
  pack: string;
  /** Inside the pack, as the pack's author laid it out. */
  path: string;
  url: string;
  kind: AssetKind;
}

export interface Pack {
  id: string;
  /** Empty when the pack has no SOURCE.txt. */
  source: Record<string, string>;
  sounds: Asset[];
  images: Asset[];
}

const KINDS: Record<string, AssetKind> = {
  wav: "sound", ogg: "sound", mp3: "sound", flac: "sound",
  png: "image", gif: "image",
};

export function kindOf(path: string): AssetKind | null {
  const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return KINDS[ext] ?? null;
}

export function parseSource(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const at = line.indexOf(":");
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

/** Splits `<root>/<pack>/<path>`; null for a file lying in the root itself. */
function split(root: string, full: string): { pack: string; path: string } | null {
  const rest = full.startsWith(root) ? full.slice(root.length).replace(/^\/+/, "") : null;
  const at = rest?.indexOf("/") ?? -1;
  if (!rest || at <= 0) return null;
  return { pack: rest.slice(0, at), path: rest.slice(at + 1) };
}

export function buildCatalog(
  root: string,
  files: Record<string, string>,
  sources: Record<string, string>,
): Pack[] {
  const packs = new Map<string, Pack>();
  const packOf = (id: string): Pack => {
    let p = packs.get(id);
    if (!p) packs.set(id, (p = { id, source: {}, sounds: [], images: [] }));
    return p;
  };

  for (const [full, url] of Object.entries(files)) {
    const at = split(root, full);
    const kind = kindOf(full);
    if (!at || !kind) continue;
    const list = packOf(at.pack)[kind === "sound" ? "sounds" : "images"];
    list.push({ ...at, url, kind });
  }
  for (const [full, text] of Object.entries(sources)) {
    const at = split(root, full);
    if (at && at.path === "SOURCE.txt") packOf(at.pack).source = parseSource(text);
  }

  const byPath = (a: Asset, b: Asset) => a.path.localeCompare(b.path);
  return [...packs.values()]
    .map((p) => ({ ...p, sounds: p.sounds.sort(byPath), images: p.images.sort(byPath) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
