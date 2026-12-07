# 0098 — A drawing of ours is a recipe over the cartridge's, not a picture

**Status:** accepted 2026-12-06 (on `prototype/combo-break`)

A fighter may need a drawing the cartridge does not have — Goku's ki charge
without its aura. It is written as a **recipe** in his `drawings.json`: which
of his drawings it is made from and what is done to it (`drop`: colours taken
out round him, what is drawn on him kept; `outline`: an even outline laid
round his body instead, as drawing 156's; `smooth`: notches between his
hair's spikes rounded over, as Vegeta's drawings outline him). The browser makes it from
the ROM as it draws his sheet (`addDrawings`, `rom/derived.ts`), lays it on a
row below the sheet, and names it like any other frame (`18_bare`) — so the
game, the entity editor and the FX lab all have it, and animations name it.
`frames.json` does not: the editor saves no frames.

Rejected:

- **A PNG made from a drawing of the original, committed** — a picture of
  the original in git (ADR 0090, ADR 0096), however changed.
- **Dropping a colour wherever the body does not surround it** (its first
  rule) — it cut pixels out of him and left the aura's ragged ends.
- **A copy of the sheet's numbers for the new drawing in `frames.json`** —
  where it lands is the browser's to work out, and two declarations would
  drift.

A picture drawn by us from nothing is a different case: it may be committed
as an open pack's is (ADR 0096); none exists yet.
