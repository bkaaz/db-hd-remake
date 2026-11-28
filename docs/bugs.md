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
- **A counter or a chase at a wall puts P1 back where he fled from** —
  *breaks play*. Seen by the owner (2026-11-28): chasing, or countering with
  a vanish, close to a wall, P1 sometimes teleports back into the very place
  he vanished out of and takes the blow there. Not yet caught in a
  recording; `combat/appearAt.ts` decides where a vanish comes out.
- **Gohan's counter strike is drawn too low** — *cosmetic*. His counter comes
  out striking with a side blow whose drawing sits too near the floor (owner,
  2026-11-28): raise it, or strike with his air kick's drawing instead.
- **The key sheet shows `?` for the dash** — *cosmetic*. Settings → keys: the
  dash has no key by design (forward or back tapped twice, `doubleTap.ts`), but
  `keySheet` prints its missing key and pad button as `?`.
- **Console warnings for Gohan's smash** — *cosmetic, maybe more*. Debug scene
  with Gohan: `[states] state "smash": "relaunch" but its reaction "lifted"
  neither launches nor has an air version`, the same for `smash_lv0`–`smash_lv3`,
  on every build of the scene.
