# Audit: the fight against Burst Limit and Sparking! Zero (2026-11-28)

**Status: a dated record, written 2026-11-28, temporary.** The session that
implements it takes each point to where it belongs — a decision to
[`combat.md`](./combat.md), work to [`plan.md`](./plan.md), a bug to
[`bugs.md`](./bugs.md), what the games do to [`inspiration.md`](./inspiration.md)
— and then deletes this file. Git keeps it. Everything about our code is as of
commit `727d52a`.

Done in the owner's Burst Limit modding session: BL's PS3 code read
(decompiled), the game measured live (a logger reading both fighters' action,
ki and fatigue every frame during a VS fight), reviews and guides read.

Marks: **[code]** read from BL's code · **[measured]** recorded in BL ·
**[src]** a manual, review or guide (linked at the end) · **[players]** forum
sentiment, not data · **`?`** not confirmed · **[rec]** a recommendation, the
owner decides.

## 1. Burst Limit, what it actually does

**Ki** [code, measured]
- A bar is 1000; the full gauge 3000. It **refills by itself** at a
  per-fighter rate — measured ~190–360 ki/s, one bar in 3–5 s — and the
  attacker gains **+81 to +91 per blow landed**. No manual charge in the
  original (the X360 recomp adds one as a mod).
- Costs measured: ki blast −100; ready-stance teleport −1000; heavy smash with
  RT −1000; each pursuit link −1000; an ultimate the whole 3000.
- Aura Spark drains the gauge by itself: measured ~300–350 ki/s, a full
  gauge ~9 s (see Timing).

**Fatigue** [code, measured] — a gauge of 1000.
- What fills it: dodge **+50**, blocked blow **+12 to +20**, blow taken
  **+21 to +42** (damage/4 in the code), big smash taken +72 to +93,
  ready-stance teleport **+150**; a move may add its own amount.
- **It drains by itself**: ~2.4/s normally (×2 with a full ki gauge),
  **~45/s in Aura Spark** (owner). An ultimate also cleared part or all of it.
- Full: not an immediate collapse. The next blow left him dizzy for ~4 s, then
  **the gauge reset to ~0** and he could act at once.

**Defence** [code, measured, src manual]
- Guard held blocks. Guard **tapped as a blow lands = dodge** (five random dodge
  animations), +50 fatigue, no ki. Away + guard as the blow lands = **ready
  stance**: teleport behind the attacker, 1 bar + 150 fatigue; free of ki in
  Aura Spark; the attacker gains 50 ki.
- **No lockout against mashing** [code, measured]: a tap that meets no blow is
  a plain guard. The owner tapped every ~0.1–0.2 s and got a dodge on every
  blow that came (five in ~3 s). The brake is the price: fatigue.
- Ki blasts are deflected with the same timing [src manual].

**Pursuit** [measured, src manual]: RT after a knockback, 1 bar a link, again
with RT + a direction. The owner's chain spent 4 bars in ~1.4 s and **ended
when ki ran out** (the last link, with 228 ki, did not connect). How the
defender escapes a pursuit was not found; Sparking! Zero's answer is taken
instead (owner, §2).

**Rush, smash, stun** [measured; Goku in Training, CPU standing or guarding]
Goku's command list in the game (owner's screenshots; □ = X, △ = Y on an
Xbox pad) and the recording agree:
- **The rush (X) is one string of up to five**; **Y ends it at any depth**:
  X Y, X X Y, X X X Y, X X X X Y. **A direction on the ending Y changes
  nothing.** The depth picks the ender: after one blow a short stun (~1.5 s,
  then he stands), after two and three a knockback each its own, after four
  a blow-away. The fifth X sends him away with an extra hit.
- **The smash (Y) has strings of its own, picked by the direction on the
  first press**: Y Y Y Y; → + Y Y Y; ← + Y Y Y Y; ↑ + Y and ↓ + Y are single
  blows (150–187 damage): **↑ + Y strikes from below and sends him up, ↓ + Y
  from above and drives him down** (owner) — the direction is where he goes.
- A rush blow ~48–67 damage of 3000 health, **+82 ki to the attacker**,
  +12–16 fatigue to the one hit; enders ~77–89 and +20–24 fatigue.
- **The stun is the heavy smash, RT + Y** (owner): 1 bar of ki, **went through
  the guard every time** (five of five, also uncharged), 327 damage, +81
  fatigue, and the victim stands stunned **~2.7 s** — long enough for a whole
  rush or a super (one was a five-hit super). Unhit, he goes straight back to
  guarding. **Charged (~0.9 s held) it is worth 1.5×** — 490 damage, +122
  fatigue — and the stun **stays ~2.75 s**: the charge buys damage, not time.
- **A charged Y breaks the guard and floors him** (144 damage, +36 fatigue);
  a tapped Y is simply blocked, no damage. One blocked smash cost a little
  health once (chip, −12).
- A guard that fills the fatigue gauge: in the middle of a rush the CPU's gauge
  ran full, it went into the dizzy state and the gauge reset (−979).

**Timing and links** [measured; ms of wall clock, 17 ms ≈ a frame at 60 fps;
Training, CPU standing]
- **One X**: hits 100 ms after the press; the victim reels **430 ms**; the
  attacker is free ~100 ms before him (**+6 frames**). X X X stopped there:
  both free at the same moment (0 advantage) — the third blow is the one a
  string should not stop on.
- **The rush's cadence**: presses ~180–330 ms apart, each blow lands
  80–110 ms after its press; every gap is well inside the 430 ms reel, so the
  whole string is a true combo with room to spare. **X3 is the slow one**:
  X1 → X2 → X3 ~190 ms apart, X3 → X4 always ~320 ms — a rhythm
  (ta-ta… ta).
- **A press too early is lost** (?, one try): X pressed quickly after X3 gave
  no X4 and nothing at all. X pressed late, after both were free again
  (~0.9 s), started a new string (X1's damage) — no combo, since X3 leaves
  no advantage. Ours keeps a press until its cancel opens (`cancelable`) —
  more forgiving, and worth keeping; a slow blow in the middle of a string
  gives the rush a rhythm, if the player can tell when its window opens.
- **RT + Y cancels a rush blow on the frame it lands** (seen 80 ms after the
  press of X3 and of X5): the stun is a cancel out of any depth, not a link.
  Its blow lands ~450 ms after the cancel; the stun then lasts ~2.75 s.
- **Out of the stun**: a Kamehameha (→ + B) started 320 ms into the stun
  lands its first hit ~1 s later — inside the stun; four hits and a fifth
  that knocks him back and down. The Super Dragon Fist (← + B, then B mashed,
  → + B) started 640 ms into the stun: six hits over ~3 s, each press
  ~250–400 ms apart, its last a **knockback in flight**.
- **What a pursuit (RT) can follow**: only a body **still flying from a
  knockback**, never one already down; **the length of that flight is the
  window**. The Super Dragon Fist's last blow sends him on a long flight: the
  pursuit is easy. The Kamehameha (a bar; 8 hits on the ground) ends in a
  knockback that lands in **0.16–0.22 s**: a pursuit came out only with RT
  pressed on its last hit (twice), and not when RT came later. The
  Kamehameha **in the air** (5 stronger hits) gave a pursuit easily (owner).
  The ender decides whether, and how easily, a chase can follow.
- **A pursuit is three links at most**, ~750 ms apart, a bar each — a cap,
  not the gauge: in Aura Spark the links cost nothing and there were still
  three.
- **The ultimate** (↑ + B): the whole gauge (3000) at once; its first hit
  ~1.9 s after the press (the cut-in), then ten hits of 109 — 1090, **36 %
  of the health bar** — ending in a knockdown; ~4.3 s in all.
- **Aura Spark**: ki drains **~300–350/s** by itself, so a full gauge lasts
  **~9 s**; pursuit links are free in it (and the teleport, per the code).
- **Ki blasts against a deflecting guard** (CPU set to deflect / reflect in
  Training): a whole B B B B string was negated, no damage; a deflect and a
  reflect are two actions of ~0.4–0.5 s each.
- **The ready stance out of a super**: the CPU teleported out of a
  Kamehameha **after three of its five hits** — gone ~200 ms (12 frames),
  then straight into its own Dragon Fist. In BL the teleport works from the
  reaction to a super's hit too (cf. our counter from a reaction).
- A vanishing attack (Aura Spark / teleport, action `0x188`): a bar, 136
  damage, sends him flying.
- **The tech roll** (CPU's auto roll on, then off): floored, he rolled at
  once (~330 ms, 20 frames) and was free; without it, lying ~680 ms and
  getting up ~670 ms — the roll saves ~1–1.3 s (60–80 frames). Whether the
  roll is invulnerable was not seen.
- **The throw** (X + A): takes hold 170 ms after the press, holds him
  ~2.7 s, 240 damage (72, then seven of 24), +18 fatigue and a little more,
  **no ki**; it ends in a short knockback (down 0.3 s later) — no pursuit
  window to speak of.
- ↑ + Y / ↓ + Y measured at 198 each; the Super Dragon Fist is five presses
  (120, 72, 72, 72, 120).
- **After the stun, the attacker is the one held**: he is locked **~2.45 s**
  after his heavy smash lands (four of four), the stun lasts ~2.75 s, so a
  rush can only start in its last ~0.25 s — a press within ~10–12 frames,
  X taking 0.1 s to land. The owner mostly missed it (the X landed 20–30 ms
  after the stun ended: a fresh combo); once it went in, and **a second stun
  in the same combo worked**, at full damage. **Supers cancel that lock**
  (a Kamehameha 0.32 s into the stun). So BL steers the stun into a super;
  the rush after it is a hard link, allowed, not punished.
- A stun on a body already in the air (after X4's launch) is no stun: he is
  knocked away instead.
- Route the owner plays: rush → RT + Y (stun) → a super → pursuit while ki
  lasts. Each step is gated by one rule: the stun by a bar and the cancel,
  the super by the stun's length, the pursuit by the super's last blow being
  a knockback, the chain by ki.

**Animation timing, for reference** [measured: all recordings together,
Goku vs Goku, medians; ms, and frames at 60 fps in brackets]. *Hit* = from
the press to the first blow landing; *next* = when the next action began
in a string (the earliest a follow-up came out in play); *whole* = the
whole animation back to neutral when nothing followed. Our sprites are not
BL's — this is a scale for feel, not numbers to copy.

| move | n | hit | next | whole |
|---|---|---|---|---|
| X1 | 109 | 100 (6) | 260 (16) | 420 (25) |
| X2 | 92 | 90 (5) | 185 (11) | — |
| X3 | 79 | 90 (5) | 320 (19) | 680 (41) |
| X4 | 52 | 100 (6) | 320 (19) | 765 (46) |
| X5 (sends away) | 38 | 80 (5) | — | 1150 (69) |
| X > Y (stun ender) | 10 | 260 (16) | — | 1000 (60) |
| XX > Y / XXX > Y | 13 / 11 | 290 / 340 (17 / 20) | — | 900 (54) |
| XXXX > Y (blow-away) | 7 | 170 (10) | — | 795 (48) |
| smash string, 1st | 26 | 270 (16) | 490 (29) | 1030 (62) |
| smash string, 2nd–4th | 10–13 | 100–155 (6–9) | 190–350 (11–21) | — |
| ↑/↓ + Y | 9 | 470–810 (28–49) | — | 940–1260 (56–76) |
| RT + Y (stun) | 42 | 440 (26) | — | 2910 (175) |
| Kamehameha | 19 | 1110 (67) | — | 2110 (127) |
| pursuit link | 13 | 320–340 (19–20) | — | 600–620 (36–37) |
| throw | 1 | 170 (10) to hold | — | ~2.9 s |
| ultimate | 4 | 1900 (114) | — | 4290 (257) |

| reaction (on the one hit) | n | lasts |
|---|---|---|
| reel from one rush blow, left alone | 9 | 430 (26) |
| reel from the 3rd blow | 12 | 595 (36) |
| reel from an ender | 8 | 840 (50) |
| stun from X > Y (two phases) | 12 | 675 + 340 ≈ 1 s (61) |
| stun from RT + Y | 11 | 2740 (164) |
| block (each blocked blow) | 39 | ~480 (29) |
| knockback in flight | 40 | ~220–390 (13–23), then landing |
| floored → lying → getting up | 16–38 | 310 + 680 + 670 ≈ 1.66 s (100) |
| landing / getting up from a knockback | 22–24 | ~470–510 (28–31) |
| dizzy (full fatigue) | 5–10 | ~510–690 a phase, ~4 s in all |

Read with it: a rush blow lands in ~6 frames and the next comes out after
11–19, inside a 26-frame reel — the string is quick and forgiving; the
third and fourth blows are the slow, heavy beats; an ender commits for
~50–60 frames; the stun is a long commitment on both sides (the attacker
~150 frames held, the victim ~164 stunned); a knockdown costs the one
floored ~100 frames.

**Goku's command list, Ki Blast and Etc** [owner's screenshots]: → + B
Kamehameha; ← + B, B B B, → + B Super Dragon Fist (a sequence); ↑ + B Super
Kamehameha (the ultimate); B B B B a string of ki blasts; → → + B a ki blast
from a dash; → + B + RT and ← + B + RT … the EX versions; **← + A the ready
stance**; LT the blow-away attack; **X + A the throw**. Ours matches on ki
(forward the Kamehameha, back the other super, the ultimate on down where
BL has up, since up is our jump); the throw differs (ours Attack + Smash).

**Buttons** [src]: A guard, B ki (←/→ + B supers, ↑ + B ultimate), X rush,
Y smash, A + X grab, A + Y taunt, LB Aura Spark, RB transform, LT blow-away
attack, RT pursuit and the aura actions (RT + Y heavy smash, RT + B mega crush,
RT + ←/→ + B EX super).

**Reviews** [src: Den of Geek, HonestGamers; others only as snippets]
- Praised: one guard button carries block, dodge and counter by timing;
  no motion inputs; chains exist but are not required; ki refilling at a fixed
  rate keeps fights a "seesaw"; audio cues help time the defence.
- Criticised: too many buttons, a steep learning curve; the core loop (a string
  that staggers, then a special) is old; defence timing is tricky for a
  newcomer; few characters, and they play alike.

## 2. Sparking! Zero, what is worth taking

[src: Bandai Namco "Combos and Features", Insider Gaming, GINX — launch-era
guides, later patches may differ]
- **Escaping the chase = Z-Counter**: one button (R1) pressed just before the
  chasing blow lands; back and forth until one side mistimes; **each link
  raises the damage of the blow that finally lands**. The owner takes this
  model for the pursuit.
- **Two currencies**: ki for movement and offence (dashes, Vanishing Assault,
  Z-Counter); a separate Skill Count for the strong defensive tools. Good
  timing refills it (deflecting a ki blast).
- **Sonic Sway**: a last-moment counter to a rush that also **drains the
  attacker's ki**.
- **Perception**: pressed *before* the blow — a read, not a reaction; a wrong
  read is the risk.
- **Revenge Counter**: escapes anything, mid-combo too, for a Skill Count — the
  sure way out beside the timed one.
- Vanishing Attack: the stick picks the launch direction. Up/down just before
  hitting a wall or the floor recovers. A guard held too long is punished.
- Windows [players]: the Super Counter's is ~2 frames; in a Z-Counter chain
  each window is shorter than the last; no lockout confirmed.
- Criticised [players, GamingTrend review]: counters too easy, so **teleport
  duels that waste time**; a Z-Counter chain becomes a race **won by more ki**,
  not by timing; some specials hit too hard, so few characters get played.

## 3. Our code against them

1. **Back + guard spends 20 ki by accident** (`combat/counterWindow.ts`). In
   neutral, guard pressed with a direction held arms the counter; *away* is
   `counter_away`, 20 ki. Walking back and pressing guard as a blow comes —
   the most common 2D defence — teleports him if it lands within 9 frames. A
   direction newly pressed while guard is held arms it too. → `bugs.md`.
2. **The lockout is harsher than either game, and hidden.** A window run out
   unmet locks the next press for 20 frames (`COUNTER_LOCKOUT`); nothing shows
   it, and a mash every ~29 frames still covers ~9 of them. BL has none; SZ
   has none confirmed. The owner finds it too harsh.
3. **Fatigue never wears off** (`combat/fatigue.ts`): hits taken (5 each) and
   counters (15/25) accumulate over the whole round, and a full gauge is a
   collapse plus 300 frames tired. In BL it drains, a full gauge is one short
   dizzy spell, and it is filled mostly by *defending* (block, dodge,
   teleport) — ours leaves blocking free. Teleports in a row spend him; the
   owner never ran out in BL or Budokai.
4. **The chase loop uses two buttons**: RB to chase on, guard to counter it, so
   an exchange switches buttons every beat. BL and SZ: one button.
5. **No cheap timed defence**: guard tapped without a direction in neutral is a
   plain block; the only timed option is the teleport. (The owner has no
   sprites for a dodge.)
6. **Manual ki charge (LB)**, while BL refills ki by itself and reviews praise
   that; LB is also BL's Aura Spark button, and the aura is in `plan.md`.
7. No tech roll after a knockdown (BL: any face button) and no ki-blast deflect
   by guard timing (BL, SZ).
8. **The rush and the stun against BL** (`combat.md` "The rush is a tree",
   `combat/smashCharge.ts`): ours lets the *direction* on Smash pick the
   rush's ender at any depth; in BL the rush's ender is picked by the
   *depth* alone, and the direction belongs to the **smash strings**: the
   direction on the first Smash press picks one of three smash strings, up /
   down a single smash. Our
   stun is S2's charge (`crumple`, 40/55/70 frames ≈ 0.7–1.2 s, once a combo,
   the top level breaks the guard, 5 ki a level); BL's stun is its own move
   for a bar, always through the guard, ~2.7 s — time for a super; charging
   it adds damage, not stun. BL's charged plain smash breaks a guard and
   floors him. No chip damage in ours yet (already in `plan.md`).
9. Smaller, to decide: the throw is Attack + Smash (BL: guard + rush); the
   counter's blow always lands (`forces`), so each counter is sure damage for
   10 ki.

## 4. Recommendations [rec]

- **One vanish button in the chase loop** (→ `combat.md`): while a chase or an
  exchange runs, the same button chases as the attacker and counters as the
  one sent flying — SZ's Z-Counter. Guard stays the neutral defence.
- **Arm the counter on the guard press only**, never on a direction pressed
  while guard is held; *away* only with a direction pressed fresh with guard
  (within a few frames), not held from before — keeps the away teleport the
  owner wants as a choice, not a habit.
- **Drop the lockout or shorten it** (try 6–10 on the debug bar's `lockout`)
  and let the price brake spam, as BL does. If mashing still wins, a small
  *visible* fatigue cost for a window run out unmet, not a hidden lockout.
- **Better timing is cheaper** (owner's idea): the last frames of the window
  are "perfect" — e.g. half the ki, no fatigue, its own flash and sound; or,
  as SZ, a refund.
- **Ki says whether he can, fatigue brakes spam**: let ki end a chase and an
  exchange (the player sees the bars run out); let fatigue drain by itself
  (fast outside combat or in the aura), filled by defending as well as by
  hits; a full gauge a short dizzy spell and a reset, not a long punishment.
- **An exchange must not be won by the bigger ki gauge**: a small fixed cost
  per link, or paid by who starts it; keep the cap of three and the shrinking
  windows; consider rising damage per link so it ends with a payoff.
- **A defence that succeeds costs the attacker** (ki or fatigue), as Sonic Sway.
- **The sure way out stays separate from the timed one**: the push-off out of
  a combo (the combo break, `combat.md` §5) for a resource, the counter for timing.
- **Ki refilling by itself** at least slowly, with Charge as a faster, risky
  option — or none; and decide LB before the aura needs it.
- Feedback for every timed action: a sound and a flash on a counter or a
  perfect one; keep the button count low (BL's main criticism).
- **The stun as a deliberate payoff**: in BL it is a paid answer to a guard
  (a bar, breaks it, long enough to cash in with a super). If ours stays on
  S2's charge, consider a longer top level and the ki follow-up the stun
  invites; keep `oncePerCombo`, which BL's "stunned, then back to guard"
  also amounts to.
- **Strings of smashes, as BL's**: Smash pressed again goes on into a smash
  string, and the direction on its first press picks which (neutral, →, ←),
  up / down a single smash. Close to the "forward/back variants of the
  rush" deferred in `combat.md` (Open), but in BL they are the smash's, and
  the rush stays one string whose ender only the depth picks. Ours spends the
  direction on the rush's *ender*; BL on *which smash string*. Both at once
  may be too many choices (BL's main criticism).
- **What follows a stun is decided by the attacker's recovery, not by the
  stun**: BL holds the attacker for most of the stun and lets only supers
  cancel out of it, so the stun leads into a super by design and a rush after
  it is a tight link for the skilled. Ours: the crumple is short and the
  attacker free at once; to steer it the same way, a long stun with a long
  recovery on the blow that causes it, cancellable only into a special.
- **Name the gate of every step of a route** (BL: the stun costs a bar and
  is a cancel; the super must fit in the stun; a pursuit needs the last blow
  to send him flying, not down, and the flight's length is its window; the
  chain ends after three links or with ki) — each limit is one rule a player
  can learn. Ours already gates the chase by the blow (`opensChase`); the
  flight as the window (long after a special's last blow, short after a
  beam) is a lever for which routes are easy and which are skilful.
- **Ki from offence**: BL's +82 ki per blow landed pays the attacker for
  attacking — with ki refilling by itself that keeps the bars moving and the
  fight forward; ours gains ki only by charging.
- Chip damage on a blocked smash (BL: small), with the guard break in
  `plan.md`.
- To consider: a tech roll after a knockdown (BL's saves the floored one
  ~60–80 frames of the ~100 a knockdown costs); deflecting a ki blast by guard
  timing (with the counter against projectiles in `plan.md`).

## 5. The owner's decisions in this session (2026-11-28)

- The **away teleport stays**: more resources for freedom — behind him, then
  another attack. Also planned with the aura mode (BL's Aura Spark: LB +
  direction vanishes behind, LB alone a vanishing attack).
- A **push-off to break a combo**, as BL: the combo break (`combat.md` §5).
- **No sprite-based dodge**; instead **better timing costs less**. A "blink"
  with an afterimage (`fx/dissolve.ts`) is still to consider.
- **The pursuit: Sparking! Zero's model is enough**; escaping it is not to be
  looked for further in BL.
- **The counter lockout is too harsh**: in those games the counter can be felt
  for a little.

## 6. Open

- How a pursuit's defender escapes in BL (not needed after the decision above).
- What the smash strings do to the one hit (not recorded blow by blow).
- BL's dodge window in frames was not measured.

## Sources

- Burst Limit manual (Xbox 360), the owner's scans (`inspiration.md`).
- Burst Limit's PS3 code (BLES00231), decompiled, and live measurements, in the
  owner's modding session.
- X360 recomp: https://github.com/iExplosiveRage/DBZ-Burst-Limit-Recompiled
  (fighter fields, layout, the ki-charge mod).
- Den of Geek: https://www.denofgeek.com/games/dragon-ball-z-burst-limit-xbox-360-review
- HonestGamers: https://www.honestgamers.com/7280/xbox-360/dragon-ball-z-burst-limit/review.html
- Bandai Namco, SZ Combos and Features: https://en.bandainamcoent.eu/dragon-ball/news/dragon-ball-sparking-zero-combos-and-features
- Insider Gaming, SZ defence guide: https://insider-gaming.com/dragon-ball-sparking-zero-defense-guide/
- GINX, SZ dodge/vanish/counter: https://www.ginx.tv/en/?p=68381
- Steam discussions (SZ counters): https://steamcommunity.com/app/1790600/discussions/0/596260925367937291 ,
  https://steamcommunity.com/app/1790600/discussions/0/6687373800507159199
- GamingTrend SZ review: https://gamingtrend.com/reviews/dragon-ball-sparking-zero-review-when-limits-push-back/
