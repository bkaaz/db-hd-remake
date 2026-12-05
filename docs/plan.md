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
   for ki blasts; chip damage and a guard break.
3. **Finish the Burst Limit audit** (`audit-2026-11-28-burst-limit.md`, owner
   2026-11-28: one item, taken together): take what is left of it to
   `combat.md`, `inspiration.md` and this file, then delete it. Left to decide
   or do: a sound and a flash for a counter landed; more damage for each link
   of an exchange; the stun and the smash strings against Burst Limit's (its
   point 8, deferred); a tech roll, deflecting a ki blast by the guard's
   timing, a push-off out of a combo; what LB is once the aura needs it; the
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
- **A shockwave out of a combo** (owner, 2026-11-28): the one being hit
  pushes the attacker off with a wave around him — no timing, no damage, back
  to neutral, dear (ki or fatigue); the sure way out beside the counter's
  timed and cheaper one (`combat.md` §5).
- **Shots meet, by strength** (owner, 2026-11-29/30, 2026-12-05): two shots
  that touch take strength off each other, rather than flying through
  (`match/projectiles.ts`); Burst Limit's effect is the one wanted.
  - **Strength from damage**, one rule for every shot: damage ÷ 16, rounded,
    at least 1 — a ki blast (18) 1, the large one (32) 2, a Kamehameha's
    levels (40, 60, 80) 3, 4 and 5 — so balancing damage moves it too, and a
    field given by hand where the rule is wrong.
  - **The strength left is the hits it lands**, the damage split over them:
    a Kamehameha of 5 worn to 3 hits three times.
  - **Seen and heard**: each point taken off is the hit sound, one after the
    other, and both shots stop a moment where they met.
  - **To check in Burst Limit** first (the owner's session, its findings to
    `inspiration.md` in our words): how long both stop; whether the stronger
    flies on smaller, slower or the same; whether a beam is worn by small
    shots and how it shows; what a clash looks and sounds like; whether a
    beam against a beam is the struggle at once; whether a shot meets a
    field, a melee blow or one's own.
- **A beam struggle** (owner, 2026-11-30): two beams that meet, pushed against
  each other — far off, after shots meeting.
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
