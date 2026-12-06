# Plan — the work queue

**This is the only queue in the repo.** What is next lives here and nowhere
else, and **a finished item is deleted** in the change that finishes it: the
reasoning goes to `adr/`, the timing is in git. The next items have a *done
when*; later ones are a line.

---

## Next: the mechanics

The order is provisional; `combat.md` says what each is. `npm run chains` has to
hold for every fighter, not only one.

1. **The aura**, with the teleport behind him and no strike that left the
   counter (owner, 2026-11-28): Burst Limit's Aura Spark has it, LB with a
   direction.
2. **The hit types:** one set (the original's beside our five), `stun`, a type
   for ki blasts; chip damage on the guard (a brace has its own, `braceToll`) and a guard break.
3. **Finish the Burst Limit audit** (`audit-2026-11-28-burst-limit.md`, owner
   2026-11-28: one item, taken together): take what is left of it to
   `combat.md`, `inspiration.md` and this file, then delete it. Left to decide
   or do: a sound and a flash for a counter landed; more damage for each link
   of an exchange; the stun and the smash strings against Burst Limit's (its
   point 8, deferred); a tech roll, deflecting a ki blast by the guard's
   timing; what LB is once the aura needs it; the
   unused `collapse` states; the tired pose's length and the camera's ease
   toward a vanish as balance fields. To watch in play: on a full gauge the
   timed counter costs no fatigue, so good timing escapes as long as ki lasts;
   an exchange's slowing doubles its windows (6, 4) in real time.

## Later: the rest of the cartridge, and the game around the fight

- **Loading the ROM without a stall** (owner, 2026-11-07): measure where the time
  goes, then a loading screen or drawing on demand.
- **The effects on the music's chip** (ADR 0092): the rendered buffers go.
- **Pause**, on Start (the keyboard's Enter).
- **Settings:** the music's level first, fixed at 30% of the effects' until then.
- **Menus** — title, select, a second round — and with them how a scene says it
  wants to be replaced; the select's fighters spill out of their slots
  (`bugs.md`).
- **Other dumps of the cartridge:** only the owner's is checked.
- **What the original does that is not read yet:** the red bars under the HUD
  while charging; `$37` set to `16` by a big explosion; idle's poses held 13–14
  frames where its script says 12; the sparks' tiles and palette; a name for
  each `sfx_<id>`.
  Whether a command or a held guard wins on a crouch's frame, and whether a
  special can start from a low guard (`guard_low` has no entries).
- **What we change of the original:** a crouching attack's two frames of the way
  down; five objects a fighter; the winners' poses in the air.
- **Nothing checks that a `sound` or `hitFx` id exists**, as one does for `anim`.

## Not yet ordered

- **Sending him to the next arena** (owner, 2026-11-30): the original's
  senders, woven into the fight rather than an animation on a button of its
  own — a choice with a purpose the attacker makes, fitting the system (what
  it costs, what it gains, how it is answered), and quick, so neither player
  waits out an animation. To think through with the owner first.

- **Damage balanced across fighters** (owner, 2026-12-05): roughly even, not
  the cartridge's — the beams' levels, the shots, back + Ki and the specials
  still carry what the ROM gave and differ from fighter to fighter
  (`npm run blows -- <name>`, `data/spawns/`).
- **A fighter's character as parameters** of the common states (walk, dash,
  jump, gravity, the get-up frame) in place of the same number overridden in
  several states — when tuning them gets in the way.
- **The combo break against Burst Limit's** (owner, 2026-12-06): BL's mega
  crush is in `inspiration.md` (measured 2026-12-06) — ours (`combat.md` §5)
  to be changed where it should be. Proposed, the owner decides: a short
  charge (6–10 frames) in the ki charge's pose, a one-frame white flash with
  the arms flung out and the rings (`fx/rings.ts`), a small screen shake, then
  the end; a guarding opponent slid back unhurt, as BL's. Still to measure in
  BL: the blast's reach between 10 and 63 units, the move in the air, and in
  the code whether the charge is untouchable at all.
- **The combo break against shots** (owner, 2026-12-06): its rings wipe out
  the shots in their reach — how many points of grinding it takes off each,
  and whether it works so at all (`combat.md` §5).
- **A beam struggle** (owner, 2026-11-30): two beams that meet, pushed against
  each other, in place of the grinding two shots do (`combat.md`) — Burst
  Limit's still to be read (`inspiration.md`, Shots that meet).
- **The chase on two buttons** (owner, 2026-11-28, to think over): RB the
  vanish and its blow, guard the vanish alone, coming out beside him without
  striking — though the fight should not rest on vanishing and striking all
  the time.
- **The AI's combos per fighter** (owner, 2026-11-28): its routes are one
  shared table (`ai/combo.ts`), a cancel he lacks simply not coming out;
  to consider, each fighter's own, from his data.
- A second player, and round rules.
- A remapping screen.
- Combos authored in the editor, as a view of the states, never a second format.
- The player's move list, once a screen exists for it.
