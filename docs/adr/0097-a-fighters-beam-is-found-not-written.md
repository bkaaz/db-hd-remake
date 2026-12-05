# 0097 — A fighter's beam, X1, is found from its way in, not written out

**Status:** accepted 2026-12-01 · replaces each fighter's hand-written
`boosts`, `charging` and RB's way out on his beam (`specials.json`), and his
rush's ways into it (`overrides.json`, `rush_1`–`rush_3`) · its charge
found past a wind-up, 2026-12-05

X1 is the state forward + Ki starts standing (`beamOf`, `combat/beam.ts`).
`npm run states` gives it, for every fighter, what a beam needs:

- **its charge**: the states Ki let go of leaves, one into the next by
  frames, from past a wind-up that leads on by itself (Mr. Buu's); a state the fighter marks `charging` extends it (Gohan's pose held
  past the top). Their frames are the boost's (`entity/boost.ts`).
- **RB's boost** on the charge's first state, for a bar, and RB without the ki letting
  the least go at once. A beam let go of at once has none.
- **the rush's way into it** off every blow of the line, A1–A6
  (`withRush`, `combat/rushSlots.ts`).

**Rejected:** writing them per fighter — Vegeta's and Vegetto's beams lacked
RB and their rush's way in until noticed in play (2026-11-30, 2026-12-01);
a check that fails where they are missing, with the fields still by hand —
it finds the gap but still asks for the same numbers retyped each time.
The enders' way into X1 (Goku's S) stays his own, in his `specials.json`.
