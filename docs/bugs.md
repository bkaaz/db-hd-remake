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
- **Back + S sometimes plays plain S** — *annoying*. Seen by the owner
  2026-11-30. Read from the states, not yet recorded: a directed Smash
  resting (`!resting:knee_slasher` for its 30 frames) falls through to
  `pressed:smash`, which asks no direction. The same for forward + S.
  Down-back counts as back since 2026-12-01; the rest is left.
- **Hit in the air, he is on the ground at once** — *breaks play*. Gohan
  (player one) in the air, Goku's punch lands on him: Gohan's reaction plays
  standing on the floor, as if teleported down, instead of reeling in the air.
  Seen by the owner 2026-11-28; which punch (a standing one or a jump's?) and
  whether only Gohan does it, not yet known — a recording would say. Maybe
  the same cause as the warnings below (`?`): a reaction with no air version
  plays its ground one.
- **The key sheet shows `?` for the dash** — *cosmetic*. Settings → keys: the
  dash has no key by design (forward or back tapped twice, `doubleTap.ts`), but
  `keySheet` prints its missing key and pad button as `?`.
- **Console warnings for Gohan's smash** — *cosmetic, maybe more*. Debug scene
  with Gohan: `[states] state "smash": "relaunch" but its reaction "lifted"
  neither launches nor has an air version`, the same for `smash_lv0`–`smash_lv3`,
  on every build of the scene.
- **The live music costs a fifth of a core** — *annoying*. Seen by Claude
  2026-12-03: ten seconds of a song take ~2s of CPU in Node
  (`apu.render`), and the worklet (`audio/chip.worklet.ts`) does that on the
  audio thread for as long as the fight lasts. Hottest: `sample` in
  `apu/dsp.ts`, `exec` in `apu/spc700.ts`.
- **The HUD is drawn again on every frame** — *cosmetic, costs a little*.
  `Hud.draw` (`hud/hud.ts`) clears its canvas, repaints both panels pixel by
  pixel with `fillRect` (`hud/panel.ts`) and uploads the texture, sixty times
  a second, whether or not anything on it changed — ~13% of the main
  thread's work once the sounds are done.
