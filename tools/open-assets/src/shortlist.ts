/**
 * The files marked while auditioning, kept in this browser only.
 *
 * A convenience, not a record: what is chosen is decided by the owner and
 * written into the repo with its licence (ADR 0096). Storage can be missing
 * (a private window), so every access is guarded and the list simply starts
 * empty.
 */

const KEY = "open-assets.shortlist";

export class Shortlist {
  private keys: Set<string>;

  constructor() {
    this.keys = new Set(read());
  }

  has(key: string): boolean {
    return this.keys.has(key);
  }

  toggle(key: string): void {
    if (!this.keys.delete(key)) this.keys.add(key);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.keys]));
    } catch {
      /* kept for this page only */
    }
  }

  /** One `pack/path` a line, to paste into a conversation. */
  text(): string {
    return [...this.keys].sort().join("\n");
  }
}

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
