/**
 * The plainest aura (owner, 2026-12-07): a border round him `width` px of
 * one colour, and the holes in his drawing filled with it — a drawing of
 * ours with its aura dropped (`_core`) has holes where the aura ran inside
 * him, which an aura behind him hides and nothing else does. One switch puts
 * it on and takes it off. Pure.
 */

import { distanceTo, grown, holesFilled } from "../sprites/mask";

/** On or off; `width` px round him, of `colour`, rounding over his notches narrower than `round` px. */
export interface Border {
  on: boolean;
  width: number;
  colour: string;
  round: number;
}

/** The px of the border round `body` (`W` by `H`), from its top left less `pad`: none where he is, none when it is off. */
export function borderOf(body: Uint8Array, W: number, H: number, pad: number, border: Border): { x: number; y: number; colour: string }[] {
  if (!border.on) return [];
  const r = Math.max(0, Math.round(border.round));
  const shape = holesFilled(r > 0 ? grown(grown(body, W, H, r, 1), W, H, r, 0) : body, W, H);
  const far = distanceTo(shape, W, H);
  const out: { x: number; y: number; colour: string }[] = [];
  for (let i = 0; i < W * H; i++) if (!body[i] && far[i] <= border.width) out.push({ x: (i % W) - pad, y: Math.floor(i / W) - pad, colour: border.colour });
  return out;
}
