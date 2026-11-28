# 0093 — The AI plays player two beside the dummy, through the buttons

**Status:** accepted 2026-11-28 · replaces the dummy's on/off switch with the
opponent switch

Who plays player two is one switch, `opponent` (`T`, the pad's Start), stepping
`off → dummy → ai` (`debug/toggles.ts`), remembered. The AI (`src/ai/`) is a
sparring partner to see how the fight plays, not a balanced opponent: weighted
chances over what it sees (`ai/sight.ts`), a plan at a time (`ai/plans.ts`),
chosen in `ai/brain.ts`. It answers with a `WorldInput` — the buttons a player
has — so it can do nothing a player could not. It sees the opponent
`reaction` frames late and its own body at once. Its dice are seeded
(`ai/random.ts`): one seed against the same hands is the same fight, which is
how a run is handed between the owner and Claude. The seed, the reaction and
the weights are the settings' AI tab's, kept in the request as the balance
tab's numbers are (`ai/address.ts`); its copy is the line to hand over.
`ai1=1` puts an AI on player one too, so a fight plays itself. In place of
its own choosing the tab may pick a **script slot** (`data/ai-scripts.json`,
`ai/script.ts`): its plans in an order, each begun once what it waits for is
seen, with weights of its own over the tab's — Claude's to write for a check. A mode's timeline is the
dummy's alone; the AI ignores it.

**Rejected:**

- **The AI grown out of the dummy** — the dummy is worth having because it
  never looks; one that reacts is a second state machine, and a recording of
  it no longer compares with the last.
- **The AI setting states or reading boxes and frame counts** — what it may
  know is what a player sees, a short list in `ai/sight.ts`.
- **`Math.random`** for its choices — no run could be asked for twice.
- **Conditions in the dummy's timeline** for a check that must wait on the
  fight — it stays blind; a check that waits is an AI script.
- **A switch apiece** for the dummy and the AI — two switches that must never
  both be on are one switch with three places.
