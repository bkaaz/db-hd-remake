import { describe, expect, it } from "vitest";
import { HitCounter, hitsWord, HOLD } from "./hits";

describe("the hit counter", () => {
  it("shows a combo from its first hit, and nothing before it", () => {
    const c = new HitCounter();
    c.tick(0, 0);
    expect(c.shown).toBeNull();
    c.tick(1, 20);
    expect(c.shown).toEqual({ hits: 1, damage: 20, since: 0 });
  });

  it("keeps the last combo a while after it ends, then lets it go", () => {
    const c = new HitCounter();
    c.tick(5, 120);
    for (let i = 0; i < HOLD; i++) c.tick(0, 0);
    expect(c.shown).toEqual({ hits: 5, damage: 120, since: HOLD });
    c.tick(0, 0);
    expect(c.shown).toBeNull();
  });

  it("counts the frames since its last hit, from naught again on the next", () => {
    const c = new HitCounter();
    c.tick(2, 30);
    c.tick(2, 30);
    c.tick(2, 30);
    expect(c.shown?.since).toBe(2);
    c.tick(3, 44);
    expect(c.shown?.since).toBe(0);
  });
});

describe("hitsWord", () => {
  it("is HIT for one, HITS for more", () => {
    expect([hitsWord(1), hitsWord(2), hitsWord(12)]).toEqual(["HIT", "HITS", "HITS"]);
  });
});
