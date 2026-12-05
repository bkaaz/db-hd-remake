# 0093 — Each side is played by the keyboard, the dummy or the AI, through the buttons

**Status:** accepted 2026-11-28 · replaces the dummy's on/off switch, and the
debug modes (`data/debug.json`), the same day · the AI scripts cut to the few
both sides know, 2026-12-05

Who plays each side is the request's (`c1`/`c2`: `player`, `dummy`, `ai`),
with the script it plays by name (`s1`/`s2`) and, for a check, where it
starts (`at1`/`at2`) — picked on the fight tab under each fighter
(`debug/control.ts`, `debug/driver.ts`). The CPU switch (`autoplay`; `T`, the pad's Start)
holds the dummy and the AI still: off, player one is the keyboard's and
player two stands.

The AI (`src/ai/`) is a sparring partner to see how the fight plays, not a
balanced opponent: weighted chances over what it sees (`ai/sight.ts`), a plan
at a time (`ai/plans.ts`), chosen in `ai/brain.ts`. It answers with a
`WorldInput` — the buttons a player has — so it can do nothing a player could
not. It sees the opponent `reaction` frames late and its own body at once. Its
dice are seeded (`ai/random.ts`): one seed against the same hands is the same
fight, which is how a run is handed between the owner and Claude. The seed,
the reaction and the weights are the AI tab's, in the request
(`ai/address.ts`). In place of its own choosing it may play an **AI script**
(`data/ai-scripts.json`, `ai/script.ts`): plans in an order, each begun once
what it waits for is seen, with weights of its own over the tab's. The
dummy's timelines are `data/dummy-scripts.json`. Both files are Claude's to
write for a check. The AI scripts stay few, each named for the one thing it
does, and the owner's checks and Claude's use the same ones (owner,
2026-12-05).

**Rejected:**

- **The AI grown out of the dummy** — the dummy is worth having because it
  never looks; one that reacts is a second state machine, and a recording of
  it no longer compares with the last.
- **The AI setting states or reading boxes and frame counts** — what it may
  know is what a player sees, a short list in `ai/sight.ts`.
- **`Math.random`** for its choices — no run could be asked for twice.
- **Conditions in the dummy's timeline** for a check that must wait on the
  fight — it stays blind; a check that waits is an AI script.
- **AI scripts kept from one-off checks** — by 2026-12-05 nobody could say
  what they did; a script written for one check goes when it is done, or
  becomes one of the few.
- **Numbered modes bundling both sides** — who plays a side, its script and
  where it stands are three picks; a number named none of them, and shifted.
- **One switch stepping off → dummy → AI** for player two alone (its first
  form) — player one could not be played, and the switch mixed who plays with
  whether he moves.
