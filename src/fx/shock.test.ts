import { describe, expect, it } from "vitest";
import look from "../../data/fx/combo-break.json";
import { gatherAt as gatherWith, GATHER_FRAMES, type Mark, shockAt as shockWith, shockLast, whiteAt } from "./shock";

const shockAt = (frame: number, reach: number) => shockWith(look, frame, reach);
const gatherAt = (frame: number, floor: number | null) => gatherWith(look, frame, floor);
const SHOCK_LAST = shockLast(look);

type Ring = Extract<Mark, { shape: "ring" }>;
const rims = (marks: Mark[]) => marks.filter((m): m is Ring => m.shape === "ring" && m.tone === "dark");
const far = (m: Mark) => (m.shape === "line" ? Math.hypot(...m.to) : m.radius);

describe("shockAt", () => {
  it("swells a dark-rimmed sphere out to the reach", () => {
    const radii = Array.from({ length: SHOCK_LAST }, (_, f) => rims(shockAt(f, 72))[0]?.radius ?? 0);
    for (let f = 1; f < 9; f++) expect(radii[f]).toBeGreaterThan(radii[f - 1]);
    expect(Math.max(...radii)).toBeLessThanOrEqual(72 + 2.5);
    expect(Math.max(...radii)).toBeGreaterThan(70);
  });

  it("shoots streaks out past the sphere while it swells, each light with a dark one beside", () => {
    const marks = shockAt(4, 72);
    const streaks = (tone: string) => marks.filter((m) => m.shape === "line" && m.tone === tone);
    expect(streaks("light").length).toBeGreaterThan(8);
    expect(streaks("dark").length).toBe(streaks("light").length);
    for (const s of streaks("light")) expect(far(s)).toBeGreaterThan(rims(marks)[0].radius);
  });

  it("flashes white at his middle as it goes off, then the rings follow", () => {
    expect(shockAt(0, 72).some((m) => m.shape === "disc" && m.tone === "light" && m.alpha === 1)).toBe(true);
    expect(shockAt(12, 72).some((m) => m.shape === "ring" && m.tone === "light")).toBe(true);
  });

  it("is nothing before it goes off, nor once its last mark is gone", () => {
    expect(shockAt(-1, 72)).toEqual([]);
    expect(shockAt(SHOCK_LAST, 72)).toEqual([]);
    expect(shockAt(SHOCK_LAST - 1, 72).length).toBeGreaterThan(0);
  });
});

describe("gatherAt", () => {
  it("raises rays off the floor, none in the air", () => {
    const rays = (floor: number | null) => gatherAt(2, floor).filter((m) => m.shape === "line");
    expect(rays(36).length).toBeGreaterThan(0);
    for (const r of rays(36)) if (r.shape === "line") expect(r.from[1]).toBe(36);
    expect(rays(null)).toEqual([]);
  });

  it("gathers a sphere that brightens as he curls", () => {
    const sphere = (f: number) => gatherAt(f, null).filter((m) => m.shape === "ring").at(-1)!;
    expect(sphere(GATHER_FRAMES - 1).alpha).toBeGreaterThan(sphere(3).alpha);
    expect(gatherAt(GATHER_FRAMES, 36)).toEqual([]);
  });
});

describe("whiteAt", () => {
  it("whitens the arena as it goes off and gives it back that many frames later", () => {
    const cues = Array.from({ length: 6 }, (_, f) => whiteAt({ ...look, white: { frames: 3 } }, f));
    expect(cues).toEqual(["white", null, null, "restore", null, null]);
  });

  it("does nothing to the arena at no frames", () => {
    expect([0, 1].map((f) => whiteAt({ ...look, white: { frames: 0 } }, f))).toEqual([null, null]);
  });
});
