# Inspiration

**We borrow, we do not copy.** The fight is inspired by the 3D games of the
Budokai line: Budokai 3, Burst Limit and Infinite World. It will come out as
something in between: a mix of their mechanics, the owner's own ideas, and
whatever plays well on our 2D sprites. Nothing here is a rule.
[`combat.md`](./combat.md) says what the rules are, and a mechanic only becomes
one when the owner settles it there. This file is a reference shelf: what those
games do, in our words, so a conversation can point at it.

Anything not confirmed by a source is marked `?`.

## Burst Limit (Xbox 360, 2008)

**The pad.** This is the default ("A Type") layout from the manual's controller
page.

| button | what it does |
|---|---|
| D-pad / left stick | move; double-tap and hold to dash |
| A | guard; tapped as a melee blow lands, a dodge |
| B | ki blast, held to charge it; with ← or → a super attack, held longer for more power; with ↑ and a full ki gauge, the ultimate |
| X | rush attack (the string) |
| Y | smash attack (the heavy one) |
| A + X | grab |
| A + Y | taunt |
| LB | aura spark (with a full ki gauge); otherwise grab |
| RB | transform (with a full ki gauge); otherwise grab |
| LT | blow-away attack |
| RT | pursuit; also ultimate guard |
| START | pause |

The manual's options screen offers two preset layouts (A Type, B Type) and a
custom one, where each button is given a move from a list.

**Mechanics the manual names:**
- **Defence.** Holding guard blocks. Tapping guard as a blow lands dodges it. A
  basic ki blast is deflected back by the same timing. Away plus guard, just as
  a blow hits, is the *ready stance*: a teleport behind the attacker. After a
  knockdown, any face button rolls.
- **Fatigue gauge.** It fills when taking damage, blocking, dodging, or using
  the ready stance. When it is full the fighter can briefly not move.
- **Ki gauge.** It fills by itself over time. Specials spend it.
- **Aura actions** cost one bar of ki and go on RT: RT + Y is a heavy smash,
  RT + B a *mega crush* (a ball of energy that pushes the opponent back), and RT
  after a knockback is a *pursuit attack*. Pursuits chain when RT and a
  direction are pressed again. Holding RT with ← / → + B is an *EX super*, a
  charged super without the charging.
- **Aura spark** (LB with a full gauge) is a short powered mode that drains the
  gauge when it ends. In it, LB with ← / → vanishes behind the opponent, LB
  alone is a vanishing attack, and holding LT after a launch starts the
  ultimate.
- **Drama pieces**: cut-scenes in the middle of a fight. Out of scope for us.

**Shots that meet** (the owner's session, 2026-12-05: BL's PS3 code read, then
measured live in Training against Vegeta's Big Bang Attack, both shots' strength
and position read every frame). Numbers are BL's own units.
- **Every shot has a strength**: the damage it has left, plus a damage per hit.
  Big Bang Attack 520 (5 hits of 104); Kamehameha 400 (5 × 80) or, charged
  fully, 560 (8 × 70); a ki blast 50, a charged one 75.
- **Two shots of different fighters that touch take strength off each other.**
  One's own shots never meet.
- **In steps.** Each step takes the same amount off both: the smaller of their
  two damages per hit — at most one hit's worth. A step comes every 6 frames
  (0.1 s) for as long as they touch, each step one hit sound in the code.
- **Both stop dead where they met**, at once, no slowing down first, and stay
  frozen for as long as the grinding lasts: 0.4 s for the weaker Kamehameha
  against Big Bang, 0.7 s for the full one. A small ki blast is over in one
  step.
- **The weaker one vanishes; the stronger flies on at once at its usual speed**,
  the same size, only weaker. Kamehameha 400 against Big Bang 520: five steps
  of 80, Kamehameha gone, Big Bang flew on with 120 and hit for 202 instead of
  ~675. The full Kamehameha (560) and Big Bang die in the same step (the
  eighth): nothing hits. A ki blast took 50 off Big Bang, which then landed
  weaker.
- **The strength left is the hits left**: the game counts them anew after each
  step (strength ÷ damage per hit). A worn shot either lands full hits and a
  last weak one with the rest, or spreads what is left evenly over fewer hits —
  both seen.
- **A shot met in the opponent's hands** grinds there; when he moved, the two
  came apart, the Kamehameha's rest flew on and hit him, and his attack was
  lost.

**A shot against guard** (measured, Big Bang, 5 hits):
- **Unguarded**: 112–135 a hit (560–675 in all), fatigue +28–33 a hit.
- **Held guard**: 24–29 a hit (about a quarter), fatigue +5–6 a hit. Guard does
  not destroy the shot: it still lands all five hits, each one chipping.
- **Timed guard** deflects a shot back, except the biggest beams (code, not
  measured). **The ready stance** (teleport, one bar of ki) escapes shots too,
  again except the biggest beams (code).
- `?` A shot against a melee blow: the code checks blows and shots apart, so
  probably they never meet; not tested.

**The mega crush, BL's combo break** (RT + B; the owner's session, 2026-12-06:
measured live in Training, both fighters' action, ki, fatigue and position
every frame, against a CPU attacking and one standing still).
- **When**: standing, and **out of the reaction to a blow**, in the middle of
  the opponent's string; also out of the dizzy state of a full fatigue gauge,
  and while getting up.
- **Cost**: one bar (1000 of 3000), taken on frame 4; no fatigue. Hit before
  frame 4, it is cut short and costs nothing.
- **Timing** (60 fps): frames 0–15 a charge, crouching a little; **the blast on
  frame 16** (0.27–0.31 s), a flash and a wave all round him; the move ends on
  frame 46 (0.76 s) — about 30 frames after the blast to be punished in, and a
  missed one was (blows landed 0.42–0.57 s in, five times).
- **Not untouchable while charging**: a blow on frame 3 cut it short, a
  special went through it at 0.24 s. A string still coming at him before
  frame 16 runs into the blast.
- **The opponent attacking**: knocked flying (136–187 damage, +40 fatigue),
  fast and far; the one who blasts gains ki as for a blow (+78).
- **The opponent guarding**: no damage, +8 fatigue, slid back ~54 units over
  0.32 s, slowing; standing again 0.6 s after the blast.
- **Reach**: always hit from ~10 units; nothing from ~63 (the edge not
  measured). `?` In the air: not tried.
- **How it looks** (screen captured at 30 fps, three takes; frames at 60 fps):
  - 0–4: the fighting stance.
  - ~6 (the bar paid): a jolt — the body twists and leans back, starting to
    curl up; **a first flash**, white rays shooting up from the ground, the
    screen washed pale.
  - 10–15: **curled up in a deep crouch** — knees wide and bent hard, the
    body folded forward, arms pulled in and crossed before the chest, head
    down; a pale glow thickens round him, the outline of a clear sphere.
  - **16–19, the blast**: he **snaps open** — legs wide, arms flung out and
    back, chest forward, head up; **a clear sphere with a dark rim** grows from
    him, black streaks shoot outward, a white flash at his middle.
  - 20–28: **a power pose** — upright, legs wide, elbows out, fists clenched
    at the hips; the sphere still growing and fading, white rays.
  - 29–46: the pose slowly eases back into the stance while **a fiery yellow
    aura** flares round him and dies out.
  - What carries it: curled small, then flung wide at once; two flashes (a
    small one as it starts, a big one at the blast); a ring with a dark rim
    and a bright middle, gone in ~10 frames; the dying aura shows the end to
    be punished in.

**How the Kamehameha's beam looks** (the owner's session, 2026-12-06: the
screen captured at 30 fps from the move's first frame, Goku's fully charged
one fired at Vegeta, 8 hits; ~2.3 s in all).
- **The charge** (0–1.2 s, held): a cyan-white ball of light in the hands
  cupped at the hip, a soft glow round him, growing.
- **The release** (~1.23–1.30 s, a few frames): a white star at the hands —
  a blinding core and long thin rays of light shooting out every way, down
  to the ground too.
- **The beam comes out** (~1.4 s): a fat, rounded head pushed out of the
  hands, wider than his body; a pure white core, cyan edges, a soft glow.
- **The beam at full** (~1.5–2.1 s): a thick column from the hands to him:
  white inside, cyan edges **spiky like flame** all along it, darker blue
  streaks behind; where it meets him, **a big spiky starburst** (white middle,
  cyan spikes) swallowing him. The hits come about every 0.1 s, the counter
  climbing; the column hardly moves, it flickers.
- **The end** (~2.2–2.3 s): the beam **thins from the hands' end**: a thinner
  tube with a round glowing ball still on him, then a thin line, then gone;
  the last hit throws him off.
- What carries it: a long charge with a growing ball, one blinding flash, then
  a beam that is white inside and spiky cyan outside, a starburst where it
  hits, and an end that narrows to a thread rather than stopping dead.

**Aura Spark** (LB with the whole gauge full; the owner's session,
2026-12-06: BL's code read, measured live 2026-11-28, the screen captured as
it began; the drain is the owner's to set in ours).
- **What it gives** (measured, manual, code): the gauge drains by itself,
  ~300–350 ki/s, a full one in ~9 s; pursuit links cost nothing (still three
  at most); the ready-stance teleport costs no ki; fatigue drains fast (~45/s);
  attack and speed up (a guide). In it LB with ← / → vanishes behind him, LB
  alone is a vanishing attack, and LT after a launch starts the ultimate. The
  code lets some moves only in it, with a bar left, and bars others from it.
- **Its start** `?`: a power-up action of ~2.5 s came before the mode's flag
  in the one take logged, ending with the screen dimmed grey, a golden ring of
  smoke round his feet and lightning on the HUD's ki bars.
- **How the aura looks**: tall **golden flames** licking up and out from
  the whole body, about half as wide again as he is, see-through yellow
  with a white-hot inner edge, flickering, a few sparks; **a strong gold-white
  outline** round the body (rim light) the whole time. The HUD's ki orb turns
  **cyan**, sparkling, while it lasts. A vanish in it leaves a big white-gold
  puff where he was. The aura stays through every move until the gauge is
  empty.
- What carries it: the dimmed screen and the ring at the start, then flames
  much bigger than the normal aura plus the outline, and a HUD that shows the
  mode at a glance.

## Budokai 3 (PS2, 2004)

Four buttons: punch (□ ?), kick (△ ?), ki (○ ?) and guard (✕). Only guard on ✕
is confirmed by the fan FAQ we read.

- **Strings** mix punch and kick freely. A direction changes some blows. The
  last blow of a string can be held to charge it, and fully charged it breaks
  guard.
- **Guard**: held, it blocks. Tapped, it dodges. Guard with up or down
  side-steps. Towards plus guard, as a blow lands, is the *teleport counter*.
- **Dash**: tap forward and hold to dash, tap forward once to leap. Tap back to
  dash back.
- **Throw**: punch + guard.
- **Ki**: a gauge of bars. A higher level adds a little attack and a lower one
  costs a little defence. Powering up is a guard-held motion (?).
- **Hyper mode**: all four buttons at once. The fighter glows, ki drains, and
  light blows stop staggering him. In hyper mode, ki after a knockback starts a
  *Dragon Rush*, a short guessing game played on the face buttons.

## Infinite World (PS2, 2008)

Built on Budokai 3's engine with things carried over from Burst Limit. The
owner liked its dash.

- **R1, the aura dash**: a burst of speed in any horizontal direction (not up
  or down). It is used to make space or to get behind the opponent. Its ki cost
  is not stated (?).
- **L1** charges ki while held, and it is not instant. Guard + L1 is an aura
  guard: it blocks everything but throws, at a large cost in ki.
- **R2** (or punch + kick) is a *blow back*: it cancels one incoming blow.
  During an aura dash it becomes a heavy slam.
- **L2**, *ki burn*: it drains ki quickly and is used to teleport-counter and to
  chase a teleporting opponent.
- Ki drains slowly through the fight by itself.

## Sources

- Burst Limit: the game's manual (Xbox 360), scans supplied by the owner.
- Budokai 3: "Advanced Gameplay Mechanics/Depth Guide", fan FAQ,
  https://www.supercheats.com/playstation2/walkthroughs/dragonballzbudokai3-walkthrough06.txt
- Infinite World: https://www.gameyum.com/dragon-ball-z/39838-infinite-world-goku-basic-moves-guide/
  and https://en.wikipedia.org/wiki/Dragon_Ball_Z:_Infinite_World
