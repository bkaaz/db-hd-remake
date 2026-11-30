# Plan — the work queue

**This is the only queue in the repo.** What is next lives here and nowhere
else, and **a finished item is deleted** in the change that finishes it: the
reasoning goes to `adr/`, the timing is in git. The next items have a *done
when*; later ones are a line.

---

## Next: the mechanics

The order is provisional; `combat.md` says what each is. `npm run chains` has to
hold for every fighter, not only one.

Items 1–7 are `audit-2026-11-29-rush-smash.md` in slices, in this order (owner,
2026-11-29); each takes its part of the audit into `combat.md` and
`glossary.md` as it lands, and the last one deletes the audit. The audit's §
is beside each.

1. **A5 and A6 for the other fighters** (§2; Goku's are picked): the
   owner's, in the editor from §2's candidates.
2. **← Ki the fighter's own** (§4): Goku's Large Ki Blast, Gohan's Renzoku, in
   place of the upward Kamehameha and Masenko; where a chase starts (§9).
3. **A special out of a combo flashes** (owner, 2026-11-30): a special paid in
   ki, started off a blow that landed while he still reels, dims the screen
   and stops everything but its start-up, so it joins the combo rather than
   letting him go; then let go it fires, held it charges on in real time,
   his hitstun running again. Out of neutral it stays as it is, to be seen.
   One rule for every fighter's specials; their damage in a combo to check.
4. **The homing dash** (§5): Charge + → for ki, stopping at his R1's reach;
   Charge + ← away; a hurt box in flight; two dashes clash.
5. **One budget of two extensions a combo** (§9): a chase, the stun, a dash
   after a body in flight; the spike ends it; in the air after a dash
   Attack hits, Smash sends on.
6. **The stun between combos** (§10): protection after a stun, with a cue;
   "a throw breaks a charge" written as a rule.
7. **What is still open in the audit** (§11), decided or dropped, then the
   audit deleted.
8. **A rush for each other fighter**, accepted by the owner, under the rush's
   rules (`combat.md`, The buttons).
9. **Launch scaling:** each lift raises less, so a juggle ends by the body
   falling out of it (`Combo.lifts`).
10. **The aura**, with the teleport behind him and no strike that left the
   counter (owner, 2026-11-28): Burst Limit's Aura Spark has it, LB with a
   direction.
11. **The hit types:** one set (the original's beside our five), `stun`, a type
   for ki blasts; chip damage and a guard break.
12. **Finish the Burst Limit audit** (`audit-2026-11-28-burst-limit.md`, owner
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

- **A fighter's character as parameters** of the common states (walk, dash,
  jump, gravity, the get-up frame) in place of the same number overridden in
  several states — when tuning them gets in the way.
- **A shockwave out of a combo** (owner, 2026-11-28): the one being hit
  pushes the attacker off with a wave around him — no timing, no damage, back
  to neutral, dear (ki or fatigue); the sure way out beside the counter's
  timed and cheaper one (`combat.md` §5).
- **Shots meet, by strength** (owner, 2026-11-29/30): every shot has a
  strength in hits — a small ball 1, a Kamehameha 3, say — and two that touch
  take it off each other, rather than flying through (`match/projectiles.ts`):
  1 against 1 both burst; a Kamehameha of 3 against a ball of 1 flies on at 2.
  Small shots can wear a beam down, as Burst Limit's do. **To weigh when it is
  taken up** (owner, 2026-11-30): is the strength left also how many times it
  hits him — a Kamehameha worn to 2 hitting twice, not three times? The
  simplest reading, and the clearest.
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
