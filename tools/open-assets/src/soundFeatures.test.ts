import { describe, expect, it } from "vitest";
import { distance, measure } from "./soundFeatures";

const RATE = 22050;

/** A sine gliding from `f0` to `f1` Hz over `seconds`, with `pad` s of silence each side. */
function sweep(f0: number, f1: number, seconds: number, pad = 0): Float32Array {
  const n = Math.round(seconds * RATE);
  const p = Math.round(pad * RATE);
  const out = new Float32Array(n + 2 * p);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const f = f0 * Math.pow(f1 / f0, i / n);
    phase += (2 * Math.PI * f) / RATE;
    out[p + i] = 0.5 * Math.sin(phase);
  }
  return out;
}

function noise(seconds: number): Float32Array {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  return Float32Array.from({ length: Math.round(seconds * RATE) }, () => 0.5 * rand());
}

describe("measure", () => {
  it("hears a rise as a positive glide, an octave as about 12", () => {
    const f = measure(sweep(500, 1000, 0.5), RATE);
    expect(f.glide).toBeGreaterThan(9);
    expect(f.glide).toBeLessThan(15);
    expect(f.flatness).toBeLessThan(0.2);
  });

  it("hears a fall as a negative glide", () => {
    expect(measure(sweep(2000, 500, 0.5), RATE).glide).toBeLessThan(-18);
  });

  it("measures only the audible part", () => {
    expect(measure(sweep(800, 800, 0.3, 0.5), RATE).duration).toBeCloseTo(0.3, 1);
  });

  it("tells a held note from a burst that dies away", () => {
    const held = sweep(800, 800, 0.5);
    const burst = held.map((v, i) => v * Math.exp(-i / (0.05 * RATE)));
    expect(measure(held, RATE).sustain).toBeGreaterThan(0.8);
    expect(measure(burst, RATE).sustain).toBeLessThan(0.4);
  });

  it("gives a noise no pitch and a high flatness", () => {
    const f = measure(noise(0.4), RATE);
    expect(f.flatness).toBeGreaterThan(0.5);
    expect(f.pitch).toBe(0);
  });
});

describe("distance", () => {
  it("puts a sound nearer a like one than an unlike one", () => {
    const up = measure(sweep(1000, 3000, 0.3), RATE);
    const upToo = measure(sweep(1100, 3200, 0.32), RATE);
    const hiss = measure(noise(1.2), RATE);
    expect(distance(up, upToo)).toBeLessThan(distance(up, hiss));
  });
});
