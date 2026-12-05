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

- **The rush's computed step and its reach test measure against different
  bodies** — *annoying*. `withReach` (`combat/rushReach.ts`) steps each blow in
  until it reaches *himself*; `rush.test.ts` checks the same line against
  *Goku*. A fighter wider than Goku (Mr. Buu) composes a rush that the test
  then fails, short by up to 16 px, and the gap has to be closed by hand with
  `lunge`. Seen 2026-12-05 composing Mr. Buu's rush: `npm run states`, then
  `npm test`.
