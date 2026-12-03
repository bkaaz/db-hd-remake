import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROM_PATH } from "../rom/cartridge";
import { ROSTER } from "../rom/roster";
import { bootedApu, renderEffect } from "./effect";
import { renderLine } from "./line";
import { songUploads, startSong } from "./music";

/**
 * The chip's output, bit for bit, as a checksum: what keeps a change made for
 * speed from changing a single sample. The sums were taken from the chip as
 * it stood before it was made faster (2026-12-03); a change meant to be heard
 * is the one reason to write new ones. The cartridge's driver never turns the
 * echo on, so they do not guard it.
 */

/** FNV-1a over the samples as the chip made them, 16-bit. */
function sum(...channels: (Float32Array | Int16Array)[]): number {
  let h = 0x811c9dc5;
  for (const c of channels) {
    for (let i = 0; i < c.length; i++) {
      const s = c instanceof Int16Array ? c[i] : Math.round(c[i] * 32768);
      h = Math.imul(h ^ (s & 0xffff), 0x01000193) >>> 0;
    }
  }
  return h;
}

describe.skipIf(!existsSync(ROM_PATH))("the chip's output, unchanged", () => {
  const rom = () => new Uint8Array(readFileSync(ROM_PATH));

  it("renders the hit 09 and the long 38 as it did", () => {
    const hit = renderEffect(rom(), 0x09);
    const long = renderEffect(rom(), 0x38);
    expect(sum(hit.left, hit.right, long.left, long.right)).toBe(GOLDEN.effects);
  });

  it("renders Vegeta's cry and the line 0d as it did", () => {
    const cry = renderEffect(rom(), 48, ROSTER.indexOf("vegeta"));
    const line = renderLine(rom(), 0x0d);
    expect(sum(cry.left, cry.right, line.left, line.right)).toBe(GOLDEN.voices);
  });

  it("plays a song's first seconds, 64 samples at a time as the worklet asks, as it did", () => {
    const apu = bootedApu(rom());
    startSong(apu, songUploads(rom(), 3));
    const chunks = Array.from({ length: (3 * 32000) / 64 }, () => apu.render(64));
    // a sum of silence would guard nothing
    expect(chunks.some((c) => c.some((s) => Math.abs(s) > 1000))).toBe(true);
    expect(sum(...chunks)).toBe(GOLDEN.song);
  });
}, 120_000);

const GOLDEN = { effects: 4012865923, voices: 2787276861, song: 3334558814 };
