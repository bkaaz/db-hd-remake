import { describe, expect, it } from "vitest";
import { queryFor, requestFromUrl, type DebugRequest } from "../scene";
import { retune, standingTab, tabChanged, TUNABLES, tunedValue, tuningLine } from "./tuning";

const BASE: DebugRequest = { scene: "debug", p1: "goku", p2: "goku", mode: 0 };
const tunable = (key: string) => TUNABLES.find((t) => t.key === key)!;

describe("tuning", () => {
  it("plays the code's value until asked, and leaves the address once set back to it", () => {
    const lockout = tunable("lockout");
    expect(tunedValue(BASE, lockout)).toBe(lockout.standing);
    const tuned = retune(BASE, lockout, 8);
    expect([tuned.lockout, tunedValue(tuned, lockout), tabChanged(tuned, "counter")]).toEqual([8, 8, true]);
    const back = retune(tuned, lockout, lockout.standing);
    expect(["lockout" in back, tabChanged(back, "counter")]).toEqual([false, false]);
  });

  it("sets one tab back and keeps the others", () => {
    const tuned = retune(retune(BASE, tunable("lockout"), 8), tunable("kiregen"), 1);
    const back = standingTab(tuned, "counter");
    expect([back.lockout, back.kiregen]).toEqual([undefined, 1]);
  });

  it("copies only what differs from the code", () => {
    expect(tuningLine(BASE)).toBe("standing");
    expect(tuningLine(retune(retune(BASE, tunable("hitstop"), 0.5), tunable("lockout"), 0))).toBe("hitstop=0.5 lockout=0");
  });

  it("offers only numbers the address takes back, from either end of each range", () => {
    for (const t of TUNABLES)
      for (const value of [t.range.min, t.range.max]) {
        // a value at its standing one is never written, so the address never has to take it (kiregen 0)
        const asked = retune(BASE, t, value);
        expect(requestFromUrl(new URL(`http://x/${queryFor(asked)}`))).toEqual(asked);
      }
  });
});
