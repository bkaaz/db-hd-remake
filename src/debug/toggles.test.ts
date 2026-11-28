import { describe, expect, it } from "vitest";
import { REMEMBERED_TOGGLES, Toggles, type Memory } from "./toggles";

function memory(start: Record<string, string> = {}): Memory & { kept: Record<string, string> } {
  const kept = { ...start };
  return { kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v) };
}

describe("Toggles", () => {
  it("starts with the boxes, the readout and the settings on, the intro, the KO, the journeys and the recording off, and no opponent", () => {
    const t = new Toggles(null);
    const all = (["boxes", "readout", "intro", "ko", "journeys", "settings", "recording"] as const).map((n) => t.get(n));
    expect(all).toEqual([true, true, false, false, false, true, false]);
    expect(t.opponent).toBe("off");
  });

  it("steps the opponent from off to the dummy to the AI and round again, and remembers it", () => {
    const m = memory();
    const t = new Toggles(m);
    const seen = [1, 2, 3].map(() => (t.flip("opponent"), t.opponent));
    expect(seen).toEqual(["dummy", "ai", "off"]);
    t.flip("opponent");
    t.flip("opponent");
    expect(new Toggles(m).opponent).toBe("ai");
  });

  it("ignores an opponent it does not know", () => {
    const m = memory({ [REMEMBERED_TOGGLES]: JSON.stringify({ opponent: "robot" }) });
    expect(new Toggles(m).opponent).toBe("off");
  });

  it("remembers the settings shut", () => {
    const m = memory();
    new Toggles(m).flip("settings");
    expect(new Toggles(m).get("settings")).toBe(false);
  });

  it("keeps the journeys off, whatever an older page remembered", () => {
    const m = memory({ [REMEMBERED_TOGGLES]: JSON.stringify({ journeys: true }) });
    expect(new Toggles(m).get("journeys")).toBe(false);
  });

  it("remembers the KO switch", () => {
    const m = memory();
    new Toggles(m).flip("ko");
    expect(new Toggles(m).get("ko")).toBe(true);
  });

  it("comes back as it was left", () => {
    const m = memory();
    new Toggles(m).flip("boxes");
    expect(new Toggles(m).get("boxes")).toBe(false);
  });

  it("never remembers a recording", () => {
    const m = memory({ [REMEMBERED_TOGGLES]: JSON.stringify({ recording: true }) });
    const t = new Toggles(m);
    expect(t.get("recording")).toBe(false);
    t.set("recording", true);
    expect(new Toggles(m).get("recording")).toBe(false);
  });

  it("tells whoever listens, once per real change", () => {
    const t = new Toggles(null);
    const heard: string[] = [];
    t.onChange((toggle) => heard.push(toggle));
    t.flip("ko");
    t.set("ko", true);
    t.setOpponent("ai");
    t.setOpponent("ai");
    expect(heard).toEqual(["ko", "opponent"]);
  });

  it("ignores a memory that does not read", () => {
    expect(new Toggles(memory({ [REMEMBERED_TOGGLES]: "{nope" })).get("boxes")).toBe(true);
  });
});
