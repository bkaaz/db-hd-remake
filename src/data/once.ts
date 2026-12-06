/**
 * A loader by name that loads each name once: every later ask gets the same
 * promise. A failed load is forgotten, so the next ask tries again.
 *
 * Why: a scene built again drew every sheet from the cartridge again, and
 * PixiJS keeps each texture made from a canvas in its cache until it is
 * destroyed — a fight restarted with the KO switch left some 70 MB behind,
 * and each start stalled longer (owner, 2026-12-06). Loaded once, a
 * definition is shared by every scene: nothing a scene does may change it.
 */
export function onceByName<T>(load: (name: string) => Promise<T>): (name: string) => Promise<T> {
  const loaded = new Map<string, Promise<T>>();
  return (name) => {
    const known = loaded.get(name);
    if (known) return known;
    const loading = load(name);
    loaded.set(name, loading);
    loading.catch(() => loaded.delete(name));
    return loading;
  };
}
