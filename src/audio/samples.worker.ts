/**
 * The sound effects, voices and lines rendered off the page's thread: each is
 * the chip run for a few hundred milliseconds, and on the main thread every
 * one of them was a frozen frame. Loaded with `?worker` by `playback.ts`.
 */

import { renderSample } from "./sampleRender";

/** What the page sends: the cartridge once, then a key per sample wanted. */
export type SampleRequest = { rom: Uint8Array } | { key: string };
/** What comes back, one per key, in the order asked. */
export interface SampleReply {
  key: string;
  rate: number;
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
}

let rom: Uint8Array | null = null;

self.onmessage = (e: MessageEvent<SampleRequest>) => {
  if ("rom" in e.data) {
    rom = e.data.rom;
    return;
  }
  if (!rom) throw new Error(`[sounds] ${e.data.key} asked for before the cartridge`);
  const { rate, left, right } = renderSample(rom, e.data.key);
  const reply: SampleReply = { key: e.data.key, rate, left: left as Float32Array<ArrayBuffer>, right: right as Float32Array<ArrayBuffer> };
  self.postMessage(reply, { transfer: [reply.left.buffer, reply.right.buffer] });
};
