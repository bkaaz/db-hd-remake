import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROM_PATH } from "../rom/cartridge";
import { ROSTER } from "../rom/roster";
import { renderEffect } from "../apu/effect";
import { renderLine } from "../apu/line";
import { renderSample } from "./sampleRender";

describe.skipIf(!existsSync(ROM_PATH))("renderSample", () => {
  const rom = () => new Uint8Array(readFileSync(ROM_PATH));

  it("renders a line key as that spoken line", () => {
    expect(renderSample(rom(), "line:13").left).toEqual(renderLine(rom(), 13).left);
  });

  it("renders an effect key as that effect, with no voice", () => {
    expect(renderSample(rom(), "rom:9").left).toEqual(renderEffect(rom(), 9).left);
  });

  it("renders an effect key naming a fighter with his voice loaded — not another's", () => {
    const vegeta = renderSample(rom(), "rom:48:vegeta").left;
    expect(vegeta).toEqual(renderEffect(rom(), 48, ROSTER.indexOf("vegeta")).left);
    expect(vegeta).not.toEqual(renderEffect(rom(), 48, ROSTER.indexOf("goku")).left);
  });
}, 60_000);
