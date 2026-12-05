# Known bugs

Things that are **wrong**, written down the moment they are noticed — by
whoever notices, owner or Claude, without asking and without fixing them on the
spot. Noticing and fixing are separate acts: a fix smuggled into unrelated work
is a fix nobody reviewed.

This is not a queue. A line here says "this is broken", not "do this next" —
[`plan.md`](./plan.md) stays the only place that says what to work on. A bug
becomes work when it is put there or when someone just fixes it.

**A fixed bug is deleted from this file**, in the same change that fixes it.
Unlike `plan.md` this file also grows, so it needs the other half of the rule:
if a line has been here a long time, either it is not really a bug or it is
worth an entry in `plan.md`.

Newest first. One entry is: what you see, where, and how to make it happen.
Severity in plain words — *cosmetic*, *annoying*, *breaks play*, *loses work* —
because a number would only need translating back.

---

- **Freeza's and Mr. Buu's dashes flicker in flight** — *cosmetic*. Their
  `m0a` / `m0b` are the cartridge's wind-up then the run's pose held while
  the button is (Freeza 9 → 14 / 17, Mr. Buu 13 → 15 / 60), and with no
  `m0a_2` / `m0b_2` of their own the homing dash loops both poses
  (`dashTo`, `combat/rushSlots.ts`). RB + forward. Piccolo's was the same,
  fixed by a run of the held pose alone (`m0a_2`, `m0b_2`).
