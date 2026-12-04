/**
 * What the browser is showing, as its URL — so a file or a list of them can
 * be handed over as a link to click (the CLI prints them). `a` is the file
 * picked, `k` (repeated) narrows the list to those files, `q` is the filter.
 */

export const PAGE = "http://localhost:5173/tools/open-assets/";

export interface Address {
  /** `pack/path` of the file picked. */
  asset?: string;
  /** Only these `pack/path`s listed; empty lists everything. */
  keys: string[];
  text: string;
}

export function parseAddress(search: string): Address {
  const p = new URLSearchParams(search);
  return { asset: p.get("a") ?? undefined, keys: p.getAll("k"), text: p.get("q") ?? "" };
}

export function addressQuery(a: Address): string {
  const p = new URLSearchParams();
  if (a.asset) p.set("a", a.asset);
  for (const k of a.keys) p.append("k", k);
  if (a.text) p.set("q", a.text);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const link = (a: Partial<Address>): string => PAGE + addressQuery({ keys: [], text: "", ...a });
