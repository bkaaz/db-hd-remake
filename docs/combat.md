# Combat

**The fight we want: simple, readable, and dynamic the way Dragon Ball is.** A
player should be able to say why a blow landed and why a string ended. This
file says what the rules are; it is edited, not appended to, and
[`plan.md`](./plan.md) is the only list of what is next. Why the engine is
shaped as it is lives in [`adr/`](./adr/).

**The context.** Long, showy exchanges are wanted. The expected opponent is the
CPU, which does not exist yet, but every rule is symmetric and built as if a
second human may sit down — a design that holds against a person also plays
well against the CPU, and the reverse is not true.

## The buttons

Burst Limit's layout, on an Xbox pad and on the keyboard as emulators lay a
pad out (owner, 2026-11-24; `inspiration.md`). Which key is which is
`input/layout.ts`'s, and nobody else's.

| button | pad | key | what it does |
|---|---|---|---|
| move | d-pad, left stick | arrows | walk, jump (↑), crouch (↓) |
| **Guard** | A | `Z` | held, a stance that blocks; tapped at the right moment, vanishes (§5) |
| **Ki** | B | `X` | the ki blast; forward + Ki is the kamehameha, back + Ki the ← ↙ ↓ ↘ → one, down + Ki the ultimate; pressed with Boost held, the combo break (§5) |
| **Attack** | X | `A` | the rush: pressed again, walks the string one blow further |
| **Smash** | Y | `S` | ends the string, at any depth, with a heavier blow |
| **Charge** | LB | `Q` | held, fills the ki meter |
| **Boost** | RB | `W` | held with a move that charges, has the whole charge at once, for ki |
| **Strike** | LT | `E` | the original's X, for its senders, until they are ours |
| **Throw** | X + Y | `A` + `S` | Attack and Smash together, the opponent in reach (`grab`), ahead of either alone, for every fighter (owner, 2026-11-26); the other a frame or two late turns the A1 or Smash just begun into it (`throwIn`) |

The other trigger, Start and the grab and taunt of Burst Limit have nothing
yet. Attack and Smash play `rush_1` and `smash` from standing, the
original's standing blows (`data/template/`); the rest of what the
cartridge's fighters do is still the original's own moves (`plan.md`),
Strike and Ki being its X and A, until it is reworked to these rules. Where the original's charge (Y + B) refills health, its one
pool, ours fills the **ki** meter, and a special costs ki rather than health:
its command row's price, and it does not come out without it. The meter holds
60 — six levels of 10, the HUD's six bars, so a cost of 5 or 10 is half a
level or one — and every fighter starts a fight with 30 (owner, 2026-11-24).
**Ki comes three ways** (owner, 2026-11-28; `combat/kiGain.ts`): the charge,
fast and risky; **1 a second by itself**, a bar in ten seconds; and **a rush
that lands** on an open body (Attack's line) pays the attacker `KI_PER_RUSH`
for the whole of it, each blow its share by its damage before scaling (owner,
2026-11-29: six light blows pay what four heavier do, and a long combo does
not stop paying; `rushKi`) — a
whole rush pays for a Kamehameha, so a special after a rush is earned by
attacking, against a fight of keeping away. Nothing else that lands pays: a
chase or a counter that paid would pay for itself, and a chase still ends
when the ki does. Rejected for now: ki for blows taken (Saiyan zenkai, a
comeback that punishes the leader).

**The rush is a tree.** Attack walks one line, and a direction + Smash
branches off it at any depth into the ender that direction names — the
player picks the end, the depth does not (owner, 2026-11-26). Smash alone is
Smash alone, in the rush as standing:

```
A → A → A → A
↓   ↓   ↓   ↓
→S  →S  →S  →S     S1
←S  ←S  ←S  ←S     S2
↓S  ↓S  ↓S  ↓S     S3      (S alone: Smash, anywhere)
```

A direction is a choice: one held out of habit picks for him, on purpose — a
direction means what he asks for, not where he walks (owner, 2026-11-26).

**A fighter has a rush only once the owner accepts how it plays** (owner,
2026-11-24); until then Attack is one blow. Goku's is the Quad Kick's four
kicks with an ender at each depth, Freeza's three of the original's standing
blows (`rush.test.ts` holds them to their picks); Gohan's, accepted too, his
Bakuretsu's four punches. **A fighter brought over** takes his senders for
his Smashes where they fit (owner, 2026-11-26): the up sender for Smash
alone, the side one for S1, the down one for S2 — Gohan's is a dive from the
air, nothing a charge can stop on, so his S2 is a punch, to try, his A2's
own (`b_bk2s`, its wind-up 2 frames shorter, for A3 into it: owner,
2026-11-28): the role is S2's, the stun, only the way in his (owner,
2026-11-27; which punch is picked per fighter, not by a rule) — and
his S3 the Rushing Uppercut. **Each press is
one blow**, each seen whole, Attack's stepping forward — its last too, or it falls
short — and every S thrown where he stands: a press made any time
during a blow is kept until its cancel opens (`StateMachine`, `cancelable`),
rush_1 and rush_2 are a `flinch`, and `npm run chains -- goku` shows the
windows. A rush is its picks, one animation a slot (`RUSH` in
`combat/rushSlots.ts` says how many), each a whole blow a
fighter can stop on, since he cannot know another press is coming — judged
by eye, as no field of an animation says it; the step and the windows are
computed from the picks (`combat/rushSlots.ts`). **One dash in mid-string**
is what makes a rush feel aggressive (owner, 2026-12-01): a pick's `lunge`,
px a frame through its wind-up, about 30–35 px — Goku's A2, Vegeta's slide
(A3), Vegetto's A2, Gohan's A6 after an A5 whose `pushes` shoves him away.
The cartridge's own whole
blows are few — a special's parts end mid-motion — so a fighter has **basic
blows** cut from his longer animations, an ultimate's quick run first, each
closed by his stance (`basics.json`); the panel lists them first. The debug panel tries
player one's under his readout (`ui/rushPicks.ts`, the scene's `rush1`,
taken by the running fight in place: `Scene.take`), copies the picks and the tempo to hand over, and plays the whole rush faster or slower — its
tempo, 50% to 200% (`rushTempo.ts`), tried before a blow's own speed goes
into its recipe as `slow`; the settings' balance tab scales every blow's
hitstop the same way, tried before `data/hit-types.json` is changed, and
tunes the ki refill and a rush blow's ki, and the counter's windows and
pause (`ui/tuning.ts`); it keeps
nothing — an accepted rush is its picks in his `rush.json`, and `npm run
states` makes the rest. Every fighter's is picked (owner, 2026-12-05), each
blow to start up in 6 frames or fewer (A1 in 5) and strike for 4–6, hit to
hit 12–16 with one slow beat allowed — a heavier blow late, for a rhythm —
and to alternate what is seen, a punch, a kick, the other arm; a blow is
made faster by its held frames (`durs`), never the tempo, which slows the
drawing evenly.

**A rush stopped short leaves no advantage** (owner, 2026-11-29; rejected,
owner 2026-12-05: one rush a combo, kept in reserve should it loop): each blow the line goes on from holds his stance until the
defender is free, however late in its active frames it landed (`safeStopped`
in `combat/rushSlots.ts`, by `holdStep` and `holdFrames`), so no blow can
begin again before he acts — the loop back into A1 is gone. Cancel on hit
skips the hold, so a string that goes on is as fast as it was; stopping, or a
miss let past its window, pays it. `npm run chains` prints it as "if stopped".

**Each blow reaches the next, A1 landed at its very tip** (owner, 2026-11-29;
`withReach` in `combat/rushReach.ts`), the next press made as early or as
late as it can be, Goku being hit (`REACH_FOE`; owner, 2026-12-05): a blow
that would fall short of a body pushed back steps in faster through its own
wind-up, just enough — the wind-up plays however
the press was timed — computed by `npm run states`, never picked. The line's last blow throws him past A1's
reach, so a finished rush ends in neutral. `npm run chains` prints both.

**After an attack, not the same one again for a while** (owner, 2026-11-29/30;
`ATTACK_REST` in `combat/rushSlots.ts`, `combat/attackRest.ts`): leaving any
blow of Attack's line or any Smash — alone, with a direction, charged, a
fighter's own back + Smash to its end — starts the rest, landed or not, of
that attack only (`restsAs`): after the rush no new A1, after a Smash not that
Smash again, each way in asking `!resting:<name>` (`rush`, or the Smash's).
A direction + Smash pressed while its Smash rests does nothing, and is spent
— never Smash alone (owner, 2026-12-03; `aimsIn`, `combat/rushEntries.ts`).
Any other attack follows at once — a rush after a Smash, another Smash after
one (owner, 2026-11-30). A walk, a guard, a chase are free, and a cancel
inside the rush is no new attack. A landing after a blow
says it again, so it counts from the landing's end — Goku's A6, a knee that
hangs in the air and lands for 10 frames without buttons. Neither a rush nor
a Smash can be thrown again and again; the stun outlasts the rest, so a
second rush after one still comes.

**How each end of the rush is taken is a rule, the same for every fighter**
(owner, 2026-11-25); only the animations are his. The line's last blow,
whichever slot it is (owner, 2026-11-29), and S1 send him off (`knockback`), S2 floors him (`down`), S3 lifts
him (`launch`) for a ki follow-up — provisional, as `EFFECTS`
in `combat/rushSlots.ts` says; the panel tries another effect on any slot.
Goku's S3 cancels into back + Ki, and every A and S of his into forward + Ki,
from the frame its hit box is gone (owner, 2026-11-25); Gohan's the same
(2026-11-26); every fighter's A into X1, his beam, computed (ADR 0097). Back + Ki is his own there as everywhere: Goku's Large Ki
Blast, Gohan's Renzoku (owner, 2026-11-30). A slot's own ways out stay through a new pick.

**A direction + Smash asks for an ender wherever Smash is pressed** (owner,
2026-11-25), for every fighter: forward + S is S1, back + S is S2 (swapped
2026-11-26), down + S is S3 — standing, crouching (over the crouching Smash) and at any depth of
the rush, where Smash alone is Smash (`AIMS`, `combat/rushEntries.ts`).
**Back + S is the fighter's own move where he has one** (owner, 2026-11-29;
`back` in his `rush.json`): one role of a short list — an overhead,
a dash-in, a blow of several hits, a push away — Goku's Spin Kick, an
overhead that beats a crouch, slow enough to see, 10 + 6; Gohan's Knee
Slasher, a dash-in; Vegeta's Energy Field, a push away, 20, in the air as on
the ground (owner, 2026-11-30); Vegetto's Aerial Kick, kicks rising up and
across, 6 + 6 + 6 + 8, in the air from its second (owner, 2026-12-01);
Freeza's Kishin Ha on the ground, a wave from the palm, 20, and his Evil
Energy from the air, 24 (owner, 2026-12-03); Cell's ki push, a push away:
his ki charge's start (18, 19), then arms up (21), no effects spreading,
sending him off as S1 does so a vanish may chase, 20 (owner, 2026-12-04);
Piccolo's High Mystic, a throw of long reach: the arm stretched out in
three reaches breaks a guard (`breaksGuard`), and where it strikes, 6, the
hand catches, pulls him in and throws him over, 20 — a body in the air
too, the arm an anti-air as well; free, as every back + S; the
cartridge's second command not asked for (owner, 2026-12-05);
Gotenks's Rolling Thunder, the cartridge's whole: three blows of the spin, 4
each, and the rising uppercut, 12 (owner, 2026-12-05); Mr. Buu's Tornado
Hip, three spins at 8 (owner, 2026-12-05); Buu's Disk Tackle, a roll forward as a ball, 22 (owner, 2026-12-05). Cell's Psychic Wave, a grab from afar that is
a hit first, stays his a6. Off any blow of the rush too, never out of the ki charge, whose ways
out are the enders'. Goku's Spin Kick that **landed** takes Smash into his
Knee Slash **once he touches the floor** (`spin_kick_land`, his
`specials.json`; owner, 2026-11-30: from high up it looked wrong): the
original's knee, slash and rise up and across, 10 + 8 + 6 — the whole of it
about 9% of a bar, below a rush and its Smash (owner, 2026-11-30). A press made on the way down
waits for it; without a hit, or without Smash, the landing's frames are the
price of the miss. Down-back
counts as back (owner, 2026-12-01), crouching too; down-forward is neither,
and plays Smash alone. It wins over a command of the cartridge on → + S: Goku's Double Kick
and Vegetto's Forward Kick have no way in. A depth's window is timed by its
own ways on, Attack and, off every blow but the line's last, every ender
(owner, 2026-11-29) — narrowed as far as the frame the blow can first land;
a miss still goes on, on the one frame its swing ends where the combo's
window closed before it (`npm run chains`: "a miss goes on at its frame
only"), so a string thrown at nothing plays to its end, slowly; Smash alone, and anything off the last, may not be a combo (`npm run chains`). Every fighter has S1–S3; all but Goku's and Gohan's are the
standing Smash, the crouching one and the crouching Attack until picked, and
their Attack, still one blow, does not lead into them yet.

**S1, S2 and S3 charge while Smash is held** (owner, 2026-11-26), Goku's first
(`charge` in his `rush.json`, `combat/smashCharge.ts`, which holds the
numbers). S3 lifts him higher each level; S1's tap still staggers him, and
from the first level it sends him off (`sendoff`): flat, in the pose of a
body sent to another arena but kept in this one, further each level. S1's
kick stays out longer and drives him forward on it, raising dust, faster and
further each level (`lunge`). S1 and S3 end a combo; S2 opens the next:
a punch, as Gohan's: Goku's is his 74 with the 70 before it to charge on
(`b_74w`; owner, 2026-11-27), driving him a little way forward, raising dust
(`lunge`); every level stuns him (`crumple`), the tap a little (`crumple_0`),
and none pushes him away, so he stays in reach (`pushes` 0; owner,
2026-11-27) — into the light reel's pose and held there, with no pause on the
blow and nothing on the art, so he who struck goes on at once
(owner, 2026-11-26: a pose held alone, a loop and a slow motion all looked
wrong) — longer each level, open to a new rush, then on his feet again — once a combo,
the second floors him (`oncePerCombo`) — and its top breaks a guard
(`breaksGuard`): the answer to a guard and to a charge braced against blows.
Below, S3 stands for any. He stops on the wind-up's last pose and lets go when Smash does —
nothing else he presses counts — or by himself at the top: a tap is the
plain S3, which lifts him low so he is soon down; held longer it is one of
three levels, each worth more and lifting higher, the top whitening the
screen. A fighter's own charge may add more, per ender in his `rush.json`
(owner, 2026-11-27; Gohan's S2 alone so far): a cry as it reaches the top
(`fullCry`); and from the second level a light where the blow lands
(`chargeLight`) and the screen shaking (`chargeShake`), both smaller at the
second than at the top. Not a longer pause, nor the screen closing in on the
blow: tried and dropped (owner, 2026-11-27).
Each level begins with a flash, and he blinks into his `charge`
colours from there, faster each level; the second begins with Saiyan
Meteor's ball charging too, the only sound of it. Begun while the opponent is still reeling from a hit
(the `combo` trigger) it starts at the first level and reaches the second in
a few frames, his stun standing still till then and leaving him enough to be
hit by that level let go on its cue (`combat/stunHold.ts`; owner,
2026-11-27), so a charged S3 can end the rush; held past that the combo is
his to drop. It can be blocked. The first level is free and each past it
costs 5 ki; where he cannot pay for the next he lets go at once, with the
level he has — every charge so (`ki:N`). Once stopped in the pose he cannot be stopped: every
blow is blocked where he stands for 3 ki, the charge going on, pushed back as
a block is, and lands once he has too little — a throw takes him, and the
push may leave the blow short (`braces`, `entity/block.ts`). Let go, it
braces the same, the whole move to his stance (owner, 2026-12-06; rejected:
until the blow is over — a shot grinding landed whole on his return); a
Smash tapped, never charged, does not, nor its chase. **A brace is not
free** (owner, 2026-12-06): each blow or point held off costs half its
damage in health besides the ki (`braceToll`, `entity/block.ts`), all of it
once he has no ki; fatigue counts that health as damage taken, though it
never spends a full gauge, which waits for a blow. A shot is not
blocked whole: it grinds on him as on a shot (below), a point every 10
frames for **3 ki** each, the price of a blow — one price for both (owner,
2026-12-06; rejected: 2 a point beside 5 a blow, and 5 for both;
`KI_A_POINT`, `match/shotsMeet.ts`): a ki blast 3 ki, the biggest Kamehameha
15, and half its damage. With no ki left a point costs its whole damage,
his move going on — he can die of it (owner, 2026-12-06; rejected: the shot
let go to land for what is left, ending his move, and health in place of
ki). Once his blow is over the shot lands for what is left.
Only a Smash's charge; X1's held does not. The charge lets go on its own, so
the biggest shots outlast it and land worn — kept so (owner, 2026-12-05;
rejected: the charge held until the shot is gone, a faster grind on a brace,
the whole shot paid for at once).

**Boost (RB) held with a move that charges has the whole charge at once**
(owner, 2026-11-26), for what the charge costs and a bar more. The rule, one
for every move (`entity/boost.ts`): the move's own charge — its states, so its
drawings, ball, flashes and sounds, nothing of the boost's own — plays to its
top fast, the button held for him, in 18 frames whatever it takes by hand,
while the opponent, his hitstun and every bolt stand still and the arena's
art dims; it ends as he leaves the charge, the bar paid then. A freeze of
both broke the flow; one that leaves him moving does not. A move says only
where its charge begins and how long it takes by hand (`boosts`) and which
states are the charge (`charging`): the enders' are made so
(`combat/smashCharge.ts`), the Kamehamehas' are in `specials.json`. Without
the ki the move goes at once uncharged — standing, crouching, in the rush,
or breaking off the ki charge.

**Smash alone: tapped it floors him, charged it stuns** (owner, 2026-11-29;
rejected for the tap: a heavy blow plus on block, an overhead hop): the tap a knockdown (`down`), the attacker's momentum, an ending;
held, every level a stun (`crumple`), a new combo's opening, its top breaking
a guard — the easiest input the strongest tool, its price the time held. No
protection after it (owner, 2026-12-05): at the quickest a charged S stuns him
again 14 frames after he is up, and a jump, a throw or a counter on its
letting go is the answer, at 10 ki a loop. Its
blow is the punch that was S2's: Goku's `b_74w`, Gohan's `b_bk2s` — S0, a
pick of his `rush.json` and the panel (owner, 2026-12-01) — 14 like an ender. The hop that was Goku's Smash alone
(`m9f`) is his A6's knee now, Gohan's Zankuu Kyaku a blow for his rush to
pick. An ender new to a rush takes only Smash's
blow — its cost, sounds and type — never how it moves (`rushSlots.ts`).

**In the air** (owner, 2026-11-26), forward + S is the fighter's dive: the
cartridge's → ↓ + Smash move — Goku's Slash Down Kick and its kind — or the
nearest he has: Cell's Negative Arrow and Gotenks's Air Dive (→ ↓ + Attack
there), Mr. Buu's Butt Drop (↓ + Smash). Vegeta has none, and Smash alone in
the air stays the jumping blow.

**A1 has a close version, A1c**, thrown instead when the opponent is within
the fighter's `closeRange.attack` — Goku's knee where his kick would reach
past (owner, 2026-11-25). It leads on as A1 does; a fighter without one
throws A1 at any range.
**Down + Attack is a sweep** (owner, 2026-11-26), every fighter's: the
crouching Smash's low kick (`crouch_b`, `m95`), not the crouching Attack's
uppercut, which nothing leads to; the air has one attack and one smash. There is no depth to step into, so down is **crouch**, and up is
**jump**.

**Guard is a stance, not a direction.** A blow is blocked only in a state marked
`guarding` — the stance and the blockstun it leads to — or one that
`braces`, which blocks where he stands for ki (a charged ender). It blocks high
and low alike; crouching only lowers the hurt box, so a high blow misses a crouching
body because the boxes miss.

**Specials are the cartridge's commands** while the port stands (ADR 0050); how
ours are asked for comes with the rework, one move at a time (owner,
2026-11-24), each in place of the cartridge's command:

- **Forward + Ki**: every fighter's ↓ ↙ → Ki move — the Kamehameha and its
  kind, or what the fighter has there instead.
- **Back + Ki**: every fighter's ← ↙ ↓ ↘ → Ki move (owner, 2026-11-25) —
  Big Bang, Death Ball and their kind — or **his own**, a shot of another
  kind than his forward one, from the same list of roles as back + Smash
  (owner, 2026-11-30): Goku's Large Ki Blast, a big slow ball, in
  place of his upward Kamehameha; Gohan's Renzoku, a volley, in place of his
  Masenko. Those two have no way in now. Vegeta's Energy Dash in place of
  his Big Bang, 5 ki: unhittable through its wind-up, then a run at 6 px a
  frame, and his spray, 32, where he stops (owner, 2026-11-30). Vegetto's
  Kakusan for now, three shots at once, 5 ki (owner, 2026-12-01). Freeza's
  Kienzan in place of his Death Ball, 5 ki, 32: a disc that closes on his
  height every frame — only his height: a shot never turns back
  (`entity/aim.ts`; owner, 2026-12-03). Cell's ki field in place of his
  Kamehameha: his back + S begun as a special, flashing, its blast in a
  ring of ki round him that sounds and grows as Mr. Buu's Energy Field's
  and strikes whoever it touches (`cell_ki_field`, a hit as wide as the
  ring), held full some 50 frames, sending him off — a vanish may leave
  the ring to chase him — 5 ki, 32 (owner, 2026-12-04). Piccolo's Yuudoh in
  place of his Gekiretsudokan, a shot closing on the opponent, 5 ki, 32
  (owner, 2026-12-05: for now). Gotenks's Aerial Kantsu from the
  ground, the cartridge's whole, its shot forward, 5 ki, 32 (owner,
  2026-12-05). Mr. Buu's Energy Field, 5 ki, 32 (owner,
  2026-12-05). Buu's Kantsu, a shot from the palm, 5 ki, 32 (owner,
  2026-12-05).
- **A special out of a combo holds him, half** (owner, 2026-11-30;
  `combat/superFlash.ts`): one paid in ki, begun by forward or back + Ki —
  not the ultimate's down + Ki — off a blow while he still reels, holds him still on a share of its
  start-up's frames (`FLASH_HOLD`, 50%: his hitstun runs half as fast), no
  dimmed screen — so one pressed early joins the combo, one pressed late does
  not. RB's charge at once, paid with a bar, stays the sure way. It ends as
  the shot leaves, or as the attacker holds on into the charge's next state:
  time runs on, so a longer charge is a risk. Out of neutral a special is not
  helped, to be seen coming. The balance tab tunes the share. Goku's rush,
  three blows, into a Kamehameha let go at once: the beam lands (33).
- **Down + Ki** is the **ultimate**: the move the cartridge kept for health 80
  or less, now for any health at 30 ki. Cell has two: Bakuretsu Rush on
  down + Ki, Tri Eruption with RB held as well (owner,
  2026-12-06: LB held is his ki charge already). Vegeta's Galactic
  Gunfire keeps its 64 px and its start just off the ground.

**Shots that meet grind** (owner, 2026-12-05; Burst Limit's, `inspiration.md`;
`match/shotsMeet.ts`): two shots of the two fighters whose hit boxes touch
grind, the stronger slowed to a quarter of its speed into the weaker, which
stands; two as strong burst at once where they met (rejected, owner 2026-12-05:
both stopping dead, as Burst Limit's do; the weaker pushed back, which
reached a fighter behind it). Each has a **strength**, its damage in points of 16
(at least 1): a ki blast 1, the large one 2, a Kamehameha's levels 3, 4 and 5.
A field is given its own (`strength` in its `states.json`; owner, 2026-12-05):
Vegeta's Energy Field, the cheaper, 3 — up to a small Kamehameha; Cell's ki
field and Mr. Buu's Energy Field 5, the biggest too. Piccolo's beam 3, 4 and
5 by level, as a Kamehameha's: it strikes again and again for less a hit,
and by its damage a full one was only 3. Gotenks's volleyball, his ultimate's ball, 5, though it hurts for
nothing (owner, 2026-12-06). Gotenks's ghosts 1: each
gone at any touch, though it hurts for 50. Freeza's Jubaku Ha **eats every
shot** it meets, whole, and flies on untouched (`eatsShots`; owner,
2026-12-05), though it hurts for nothing. **The ultimates meet shots** — Freeza's Flaming Headbutt, Cell's Bakuretsu Rush and Tri
Eruption, Gohan's Suki Combo, Vegetto's Galactic Juggle
(not its tired pose once it misses),
Buu's Putty Uppercut, Mr. Buu's Buu Breath, Goku's Saiyan Meteor's run (owner, 2026-12-05/06; `meetsShots` on their states, the whole
move): every shot grinds on him as on a Smash's charge, 3 ki a point, his
whole move at a quarter meanwhile — its clock too, or the flight ran out
short of the opponent — his health once he has no ki, as on a charge; none stops him
(rejected, owner 2026-12-06: the move as a shot of 5, one as strong gone at
once and him stopped). Freeza flies with no body to hit, so a shot meets all
of his boxes. **A melee blow is tanked the same** (owner, 2026-12-06;
`entity/block.ts`): 3 ki and half its damage, unpushed, in the air too and
through a blow that breaks guard; with no ki — an ultimate's 30 often leaves
none — its whole damage, and on he goes (rejected: the blow landing once he
has no ki, as on a Smash's charge). A blow he tanks does not turn him: a
counter's from behind, or one from a body that jumped over him, turned
Gohan's and Cell's runs back onto whoever dodged them (owner, 2026-12-06:
too strong). Goku's Meteor tanks only its run: the blows
after the teleport can be cut short (owner, 2026-12-06; rejected: the whole
move tanking), and it goes on to its scene only when the first of them
lands open: blocked, it ends there. **Goku's and Cell's back + Ki tank the same**, the whole
move from its first frame to its last (owner, 2026-12-06): Goku's Large Ki
Blast, Cell's ki field. Piccolo's has none of this: it is a grab.
A point comes off both on the frame they touch and every 10 frames after
(Burst Limit's 6 was too quick on our fewer points; owner, 2026-12-05), each
with the hit's sound and spark between them; the one worn to nothing bursts,
the other flies on at once, as fast and as big, and **lands for what it has
left** — a Kamehameha of 5 worn to 4 deals 64 of its 80. Two as strong do
not grind: both burst at their first touch. One's own shots never meet. Rejected (owner, 2026-12-05): a
shot meeting a melee blow, which it lands on as ever; a guard timed to send a
shot back; a shot landing as many hits as its strength, as Burst Limit's do —
a full one lands its one blow.

**Goku and Gohan ask for nothing by the cartridge's commands any more**
(owner, 2026-11-26): a motion of more than one direction is not ours. A is the
chain, S and Ki take a direction; what is left of his moves — the Knee
Slash, Double Punch, Spin Kick, the senders, Large Ki Blast, Side Slash, the
teleports, and Gohan's alike — stays as states nothing leads to, their
animations' stock. Vanish
comes for every fighter without an animation of its own. The others keep
their commands until each is brought over.

A direction counts only alone: down-forward or down-back + Ki is none of them, and plays the ki
blast. Where a command of the cartridge also ends in that direction and Ki,
the command wins (`inTableOrder`, `rom/entries.ts`). One thing about it is settled
(owner, 2026-10-31): directions count in the order they were **pressed**, so a ↙
held through ↓ ← → is not also ← ↓ →.

**A command on the ground is still read just after takeoff** — for the
cartridge's fighters, whose commands are the original's (ADR 0050): for
`TAKEOFF_GRACE` frames off the floor (`input/command.ts`) both tables are
read. The original's jump stands 2 frames on the floor and reads the
ground's only there, so Galactic Gunfire's ↑ ↓ Y had to follow ↑ within a
frame; ours leaves time to roll it (owner, 2026-11-03). Only a jump state
with an entry for the move lets it out.

**Ki is its own meter**, filled by holding Charge. A state that spends
it says so with `cost`, and a move nobody can afford does not come out.

## A blow is an animation plus a hit type

A blow is authored as **which animation** and **which hit type**. The animation
gives the poses, the boxes and the timing; the type gives everything that
happens to whoever is hit — the reaction and its numbers. What the blow
costs is its own `damage`, on the state. Types are one table shared by every
fighter, `data/hit-types.json`, and a state may not override a type's number:
a blow that needs another reaction is another type.

| type | code | what happens to the opponent |
|---|---|---|
| flinch | `fl` | held where they stand, for the next blow |
| stagger | `st` | stays standing, pushed far back |
| knockback | `kb` | flies away and bounces |
| launch | `la` | lifted into the air, to be juggled |
| slam | `sl` | driven into the floor |
| bounce | `bo` | driven gently down and ahead, off the floor flying back as a knockback does, then down (`driven`, `driven_up`) — Piccolo's A6 |
| light | `li` | the original's light reaction: 14 frames, held where they stand |
| heavy | `he` | the original's heavy one: 26 frames, pushed further |
| down | `dn` | the original's knockdown: thrown up and back, then the get-up |
| long | `lo` | the original's jump attacks: the light reaction's pose held 24 frames |
| high | `hi` | the original's high knockdown (move `1e`): thrown steeply up, hittable until it lands |
| trip | `tr` | the original's short knockdown (move `19`): no bounce, up again 12 frames after landing |
| halt | `ha` | the original's heavy reel stopped dead, no push (`$0D:D622`) — Saiyan Meteor's opening blow |
| crumple | `cr` `cl` `cx` | pushed back and stunned on his feet, the light reel's pose, then bent over panting (`crumple_pant`) while 20 frames or more are left, no pause on the blow, 40, 55 or 70 frames, open to a new combo, then standing; once a combo — a charged Smash alone |
| lift | `lf` | taken up along with the attacker, level with him the whole flight (`carries`), down flat on landing — no blow of the rush's takes it now |
| sendoff | `so` | thrown flat across the screen; off its edge he bounces back, a little health and a thud, no burst yet, and can be hit on the way (`wall_bounce`) before he lands and lies, or chased on (`chaseable`) — a charged S1 |

In conversation a blow is written as its code plus **any frame of the move** —
`fl30 fl39 la187` — and `npm run which` says what that points at.

**An animation is the cartridge's move**, named by its id (ADR 0017), and one may
serve several blows. It always plays through; a pose held longer is another
animation, not a field on the blow.

## Chaining

**The first frame a fighter can act takes what he asked for** (owner,
2026-11-24): a state entered on a frame reads the buttons, directions and
commands on that same frame (`StateMachine.entered`), so a move ending loses
no frame before the next and the buffer keeps a press its whole window.

- **Link** — the attack finishes, control returns, the defender is still in
  hitstun. It falls out of hitstun against recovery; nothing builds it.
- **Cancel** — the attack is interrupted by the next one, through the
  `cancelable` trigger, up to its `cancelBy`. **A blow that landed or was
  blocked cancels as soon as its hit pause ends; one that missed only once its
  last hit box is gone** — the last frame, if it is drawn to the end — so a
  string thrown at nothing is seen whole, and that is its price (owner,
  2026-11-29, to be tried in the game; `StateMachine.cancelable`,
  `cancelWindow` in `combat/swing.ts`). A blow of several hits (`rehit`) waits
  as a miss does, or it would cut off its own hits. Its button, pressed any
  time in the blow, is kept until then, not for the buffer's 12 frames.
  `npm run chains` prints both openings. The debug scene's **hitstun** switch
  (`H`) puts the hitstun bar over a reeling fighter: what he has left, what
  the next blow has to land inside.

**A link is a true combo only if** `hitstun ≥ window + start-up of the next
blow`, counted from the frame the blow landed, at the blow's depth in the
string, where scaling (§3) has shortened the hitstun. The window is the worst
case because the player decides when to press. `npm run chains` prints every
link with its margin, and `npm test` refuses one that does not hold.

- **Design a string from its last link**, where scaling has taken the most.
- **A move's place is decided by its start-up**, not only its look: a slow
  move cannot sit inside the rush, because no link's hitstun covers its wind-up.
- **A move never cancels into itself.**
- **The hit box is out for the active frames and no longer; the pose is held
  through recovery.** Recovery is what a whiff looks like and what makes it
  punishable.

## The rules the engine enforces

### 1. Hitstun

How long the defender is helpless, in frames, set by the blow (its type) — never
by the length of the reaction's drawing, which holds its last frame or is cut
off. Frame advantage is `hitstun − the attacker's remaining recovery`. Hitstop
does not eat hitstun: it freezes both fighters equally. Knockback is a
reaction's `vel` for as long as the hitstun lasts, so every reaction names its
own horizontal push, and a blow turns the fighter it lands on toward the one
who threw it. A reaction ranked above zero cannot guard.

### 2. The combo counter

One integer on the defender (`combat/combo.ts`): up by one per blow taken, back
to zero on entering any state of rank 0 — any state that is not a reaction.
Everything below reads it.

### 3. Scaling

Each blow in a combo is worth less than the one before it, in **damage** and in
**hitstun**, down to a floor (`combat/scaling.ts`). Damage scaling keeps a long
combo from being a round; hitstun scaling ends a ground loop by itself, because
the defender eventually recovers before the next blow. No **launch** scaling, each
lift raising less (owner, 2026-12-05): the relaunch budget, §4, already ends a
juggle. **Counted in blows, not hits** (owner,
2026-11-29; `Combo` in `combat/combo.ts`): a blow of several hits (`rehit`)
scales once, its later hits worth what its first was; the HUD's counter still
shows hits.

**The curve** (owner, 2026-11-29): each blow takes 6% off the next,
down to 35% of a blow's damage and half its hitstun — gentle, so a long combo
still pays. A blow **paid for in ki** (`paid`: a charge's levels that cost ki,
a chase's blow, the counter's) never falls below 60%, so spending at a combo's
end is worth it. **The stun takes no step** (`keepsScaling` on `crumple`): the
combo it opens goes on from where this one stood, neither reset nor scaled
further. On for both sides (`comboLimits` in `data/rules.json`; off it turns
this and the relaunch budget, §4, off together). The settings' balance tab
tries its step and floors in the game (`ScalingTuning`), before the code's
numbers change.

**What a blow is worth** is a budget, not a number each: the whole rush is
`RUSH_DAMAGE` split over Attack's line, the same for every fighter however long
his line; a direction + Smash `ENDER_DAMAGE`, a charge's levels a multiple of
it (`combat/rushSlots.ts`, `smashCharge.ts`). A fighter's own specials keep the
cartridge's numbers for now. Measured on Goku (2026-11-29, of 400): five rush
blows and S1 tapped 47 (12%); three, the stun and six more 73 (18%).

### 4. Relaunch

A blow whose type may lift or floor a body that is already helpless spends from
a budget (`RELAUNCH_LIMIT`, `combat/combo.ts`). Past it the blow still hits and
hurts, but the victim keeps falling on the arc they were on. Only a *re*-launch
counts: the opener lands on someone in control of themselves. **A move spends
once** (owner, 2026-12-03): the hits it goes on to by itself, with no button
asked (Vegetto's back + S, four kicks up), lift to its end on its first hit's
spending (`StateMachine.move`).

### 5. Vanish — a counter, not an escape; and a chase

**The chase is built** (owner, 2026-11-26): while the opponent flies off a
charged S1 (`sent_off`, `chaseable`), or off S3 or Smash at any level (their
blow `opensChase` on whatever it sends him into), RB pressed (`pressed:boost`)
— **without forward**, which is the dash after him (below; owner,
2026-11-30) — spends a bar and he vanishes — his drawing left behind thinning into a lattice of pixels,
to the teleport's sound, and built up again where he comes out (`fx/dissolve.ts`) — comes out — pressed early, only once the opponent has flown a little
(`flown:N`) or once his flight is about to end (`landing`), later at once, the
opponent hanging where he is from then on, so a low flight stays in reach; not
at all, the bar kept, where he is about to be out of reach (the high reel's
last 16 px, `combat/hitGate.ts`; owner, 2026-11-27) — past the
opponent on the side he goes (his last frame's move); off a wall, between it
and him, so he is sent across rather than back into it, the blow's middle on
him as he flies off from there; as far as the arena's edge lets him (a vanished body holds no camera; while he is gone it eases, 8 px a frame, to frame the opponent and where he will come out, so he comes out on the screen — owner, 2026-11-28 — and cuts there if it is not there yet) — or,
where not even the blow's middle on him fits, on the near side, that close,
driving him into the wall, off
which he bounces back far, open to the next vanish (`combat/appearAt.ts`,
`wall_bounce`; owner, 2026-11-27) — at his height, as far as his blow
reaches, facing him, hanging there while the opponent stands still, and
throws his S1's first level again — or the blow his `rush.json` names,
Goku's air kick (`chaseAnim`), its reaction taken whatever he reels in
(`forces`) — sending him back at the top's speed, always
to the edge, and faster again with each chase after the first (`quickens`), down and
not up while he flies above the attacker's own jump (`sinksAbove`, so a
chase keeps to a jump's height; `combat/chaseLaunch.ts`), then falls as from a jump: up to three times a combo (`chased:N`; rejected, owner 2026-12-05: one budget of two shared by the chase, the stun and the dash after a flight, which seldom catches him), the opponent bounced
from side to side, then on to the wall. Made with every S1 that charges
(`combat/smashCharge.ts`). The sendoff spends no relaunch: a throw across,
not a lift. RB with down held vanishes **over** him instead, where his
`rush.json` names the blow for it (`chaseDownAnim`, Goku's air punch down):
it drives him into the floor (`spike`), which costs him 20 more, off which
he bounces up (`ground_bounce`), open to a blow but to no vanish: a spike
is the chase's last. Its flight is drawn as a body sent to another arena, which has
no boxes; it stands in the heavy reel's body (`boxesOf`), or nothing could
hit it.

**The counter** (owner, 2026-11-28; Burst Limit's ready stance and its
attack, `inspiration.md`) is built from neutral, from a reaction, as an
exchange and against a shot. **Every counter strikes**: a
blow landing while it is armed teleports him behind the attacker, gone 6
frames, the attacker held meanwhile, out striking — as close as the blow's
middle on him — with his chase's blow (his
S1 without one; `combat/counterWindow.ts`, `combat/counter.ts`). On his feet
— walking, crouching, guarding, blockstun, the air — two ways arm it: **guard
with towards** (pressed with it held, or towards pressed with guard held),
the easy one, its window 9 frames, for a bar (10 ki) and fatigue; **guard
alone**, pressed fresh, the timed one, its window 5 frames, for a bar too
(owner, 2026-11-28; it was half) and no fatigue — hard to land, so better
timing costs less. **Away with guard is a guard**, never a counter, so
walking back into a block teleports no one; a guard held from before is a
guard. **Reeling — from any blow, the rush's flinch too — and in an exchange, guard
alone or RB** arms it, whatever the direction: sides change too fast there to
tell (its window 8 frames reeling), and the button that chases counters a
chase, so an exchange is one button each way, as Sparking! Zero's
(owner, 2026-11-28). On his feet RB is the boost's and the chase's, never a
counter. A rush that lands may be escaped, as in Burst
Limit (owner, 2026-11-28; it was closed before). It arms only **while the opponent attacks** — in a blow, or gone
in a vanish or a counter coming — and only with the ki for it: a guard put up
at nothing is a guard, and costs nothing. So **a charged Smash is not
countered on reaction**: its charge is no blow, and its release strikes as
it starts (S0) or within frames — the reward of a charge that roots him
where he can be hit; a tapped one is countered as any blow (owner,
2026-12-05). A counter also comes out at least 24 px behind, beside him and
not in him, and the blow it met lands on no one after (`combat/counter.ts`,
`combat/swing.ts`). The windows, the pause and the slowing are the balance
tab's to tune.

All but the timed one cost fatigue too (§8): 10 from neutral and in an
exchange, **15 from a reaction** — an escape out of a combo is worth more
(owner, 2026-11-28; it was 15 and 25) — and whoever escapes too often fills
the gauge: none but the timed one is left him, and the next hit
spends him. Gone, he leaves the drawing he had as the blow came. **A window that runs out unmet costs nothing**, and a
press while armed draws nothing out. Rejected (owner, 2026-11-28): a lockout
after a miss, which hid its price and punished a fair second try (Burst
Limit has none), and fatigue for a miss, which tired a player guarding
through a string. Never from the floor or getting up, nor from one's own attack. **As it comes
in, everyone stops** and the screen dims, 20 frames for every counter of an
exchange alike; the dim lifts as he comes out striking. **Then the game plays
at half speed** while he is gone and out striking, until his blow lands or is
countered — so a run of teleports reads: who comes out where, whose blow is
whose (owner, 2026-11-28). Rejected: pauses shorter for each counter of an
exchange, for its pace. A window is not aged by a pause, so one
pressed in it is still armed when the strike comes. A
blow countered holds him no longer: a chase's, whose maker is then held by
the counter's. In the corner it lands behind and swaps sides. **Against a shot** it comes
out behind the shooter, who stops for the pause and is held by the counter
while the shot flies on at no one; a shot of his out is an attack a guard
may meet (owner, 2026-11-28). A teleport behind him without a
strike is not a counter: it waits for the aura (`plan.md`).

**A counter may be countered — an exchange**: the one whose blow was
countered may counter the counter's as it comes, from the blow he is still
in, and so on — a chase's blow countered from the flight it sent him on is
the exchange the owner asked for. Each counter after the first has a
shorter window, 6, then 4 frames; three at most; a bar and 15 fatigue paid
for each (`armFor`).

**The combo break: RB with Ki held**, or the two at once, no direction held
(owner, 2026-12-06; `combat/burst.ts`), after Burst Limit's mega crush
(`inspiration.md`). On his feet RB pressed with Ki held is the boost of a
charge, and a direction with them a special (Tri Eruption, the dash's
Kamehameha) — but reeling, or with his blow countered, any order and any
direction breaks: nothing is charged or aimed there. The sure way out beside
the counter's timed one — no timing, **dear**: 20 ki, and 25 fatigue (none for now, owner 2026-12-07,
while its look is tried). A gauge
it fills, or full already, spends him: he pants as soon as it is over, not in
it. It comes wherever a counter may be armed — on his feet, guarding,
reeling, juggled, from a blow of his countered — and needs no blow coming:
done at nothing it is a whiff, punished by its end. **Not from the floor nor
getting up, nor while held, nor against a throw or an ultimate** (down + Ki,
the whole move; `StateMachine.inUltimate`), nor panting.

It plays as Burst Limit's, shorter: **curled up** 8 frames in his ki charge's
first pose and its cry, untouchable; then **flung open** — a small shake, the
sound `burst_0a` once (not the charge's loop), **a ring coming out from
behind him as he curls up**, grown round all of him by the time the blast lands
(owner, 2026-12-07: it was still small in the hit pause; `blastAhead`), coming out from
behind him until all that is drawn of him is inside it**, filled solid in
what is left of his aura's colour, — his head and his
feet on its edge (`roundOf`), centred on what is drawn, — the rim of a ball whose middle is not drawn,
after Burst Limit's sphere (owner, 2026-12-06), drawn in whole px as
Vegeta's charge draws its ring: thick and white, then one px, still white,
as it goes — centred on it, swelling from
there by a set amount, **held behind him a while, flickering, as Cell's Energy
Field is**, then spreading out and fading — sooner if he leaves his charge
(`burstBall`) first; the arena dimmed meanwhile, as Saiyan Meteor dims it, lit
again as he leaves his charge (owner, 2026-12-07);
he goes white as it goes off and fades back to his colours over that charge (owner, 2026-12-06: kept small; `combat/burst.ts`'s
`blastCircle`, `fx/shock.ts`, its numbers `data/fx/combo-break.json`, set in
the FX lab). The ball is the blast's reach — what is seen is what hits, so a
bigger fighter's reaches further — for 5 frames, and keeps with his own
frames — held still in the hit pause the blast lands with, as he is, so a blast
that lands looks as one that misses (owner, 2026-12-07; it ran on through it). Rejected: a ball out of a fixed middle, the size
of Cell's Energy Field (64 px); a ball fading as it grows, gone with the blast;
a ball shrinking away; BL's black rim; a filled ball, in white or in his aura's yellow; a smooth line; rays, a gathering sphere, streaks and rings
round a dark-rimmed sphere, the arena white; a burst of his own outline. Then about 31 frames of its end, where he
can be hit (owner, 2026-12-06; it was 30, then 15): his ki charge played whole
— its start as he curls up, its loop from the blast and on round about twice
more, its end back to his stance (`burst_settle`; rejected: the charge looped
the whole end, its last pose held, and Goku's sprite 142). In the air (move 71) he hangs while it goes out and a little
longer, then comes down in a somersault — his jump back's flip, up and back a
little as off Goku's Slash Down Kick that connects (`burst_air_flip`, owner,
2026-12-06; rejected: simply falling). The blast
**throws far** (`knockback`, `blown`) for 10 and no chase after it, and pays
him ki as a blow of the rush; **no counter meets it**. A guard holds it, takes
8 fatigue and **slides back** in a reaction of its own (`guard_shoved`),
slowing, out past its reach. **It beats a vanish and a counter**: one coming
at him holds him still no longer once he bursts, its pause neither, and one
gone at him comes out at once where he would have, into the blast.

Rejected (owner, 2026-12-06): LB with guard, its first chord, and RB with
guard, which a reeling body's counter takes; Burst Limit's 16 frames of
charge open to blows, which a rush's next blow, 10–15 frames apart, would
always beat; its one bar with no fatigue, and a break while panting or
getting up; a break from the floor, where a fall already ended the combo; a
break the opponent may counter, an escape escaped. Its numbers are the
template's (`burst`, `burst_blast`, `burst_air*`, `guard_shoved`,
`data/template/states.json`) and `burst.ts`'s.

### 6. The corner

Being backed against the wall is meant to be dangerous, but escapable.
**Knockback that cannot be spent on the defender is spent on the
attacker**: a shove into the screen's edge passes to the other fighter,
reversed (`combat/corner.ts`, the original's `$0D:C8F0`, ADR 0081) — except
from the standing reels, which the original keeps at the wall too. The same
principle `push.ts` uses when one body is pinned.

### 7. Reaction rank

Flinch 1 < stagger 2 < knockdown 3 < on the floor 4, and **a blow never lowers
the rank the defender is already in** — it still lands and hurts, and the
victim keeps doing what they were doing. An equal rank re-enters, which is what
a combo is. Rank is compared after the air version is chosen, so a flinch on a
falling body becomes a juggle. Nothing forces rank 4, and a fighter on the floor
is `invulnerable`.

### 8. Fatigue

Damage taken, counted (owner, 2026-11-29; hits counted 2 each before): a
gauge of 100, a whole rush's damage adding `perRush` of it — about Burst
Limit's — whatever dealt it: a blow, a shot, a throw, a scene's last blow;
the damage it actually cost him, after scaling. **A blocked blow 1**, so a guard that only guards wears
out, in place of a guard break not yet there (`plan.md`); a counter costs its
own (§5). **It wears off by itself**, 1 a second, once 3 seconds have passed
without a hit, a block or a counter — never off a full gauge, which waits for
its hit (`combat/fatigue.ts`; owner, 2026-11-28, faster than Burst Limit's,
since a full gauge costs more here). Simpler than the original's stun gauge,
where each blow takes its own amount.

**Full, it stays full** (owner, 2026-11-28; Burst Limit's way, measured): he
plays on, but no counter that costs fatigue arms — only guard alone, the
timed one, which costs none. **The next hit taken spends him**: the gauge
empties, the hit's reaction plays out — a juggle, a fall, getting up — and
once he is on his feet he stands **tired**, bent over, panting (`40`,
`onTired`), for 180 frames, where any blow ends it — never mid-juggle, never
lying. From the hit that spent him to the end of his panting no hit counts:
he pants from an empty gauge. Panting, he has no counter at all. The balance
tab tunes a hit's and a counter's fatigue. The hit that empties his health counts too: with the debug scene's KO switch off the fight goes on, his health filled again at once. Rejected: the original's collapse (`1d`) the
moment it is spent, thrown up and away and lying, then 300 frames tired, and
a counter that fills the gauge leaving him panting at once.

## How the engine plays a blow

What the engine does today, in the order a blow happens. A field's exact
meaning is its declaration in `src/entity/states.ts`; why it is shaped so is
in `adr/` (0003, 0013, 0014, 0019, 0035).

- **The state.** A state plays one animation and leaves only by a transition
  in its data (ADR 0013). A blow is a state with a hit type and its own damage
  (ADR 0019); a move the cartridge cuts into parts is a state per part.
- **Contact.** A hit box overlapping a hurt box lands once per swing. The
  defender's `defence`, a per cent, comes off the blow's damage — not the
  cartridge's subtraction, which ate light blows whole; zero for everyone to
  start with (owner, 2026-11-29) — then the combo scales it
  (§3). The type names the reaction; the defender's state may redirect it by
  `ifAirborne` / `ifCrouching`, and a stance blocks into its own `guard`, the
  file's `onGuard` otherwise. A body hit again in a reaction that says
  `ifHitAgain` goes where that says for its first few blows.
- **The pause and the stun.** Hitstop freezes both fighters and every bolt;
  hitstun then runs on the defender (§1). Rejected (owner, 2026-12-05): a
  lighter pause for the rush's blows, 5–6 — their 8 against the enders' 12
  stays.
- **The spark** stands at the leading edge of the boxes' overlap for a melee
  blow (`impactPoint`, `combat/hit.ts`) and at its middle for a bolt — ours,
  not the cartridge's, which puts it between the boxes' centres. A blow that
  says `hitLight` leaves light where it landed (`combat/hitLight.ts`).
- **The shove.** A reaction's `shove` starts at its speed and loses 0.25 px a
  frame (`combat/knockback.ts`); one that reaches the screen's edge passes to
  the attacker (§6). An attack's `launches` replaces the launch of the
  reaction it sends into.
- **Bodies.** Two fighters are kept apart by their drawings' `push` boxes —
  body and head, each against each, in the air too — half the overlap each
  (`combat/push.ts`). A drawing without them, and a held body, push nothing.
- **In the air.** A state's `air` sets vx, vy and gravity on named frames, the
  move's handler's order (`entity/air.ts`); `velAt` does the same on the
  ground.
- **Spawns.** A state `fires` a bolt or puts out an effect (ADR 0014): a bolt
  has a `foe`, its own blow and the fields its object's code gives it
  (`outlivesHit`, `rides`, `endsWithMove`, `burstsAbove`, `landsAs`); an
  effect rides its owner by `follows`.
- **Holding the opponent.** `grab`, `seize`, `finale`, `frees` and `throwsFoe`
  move the other body from the holder's state (ADR 0035).
- **A parry** is the defender's own move: a state with `parry` turns an armed
  blow whose hit box touches his back on the striker, unless the striker's move
  is on his fighter's list (`match/parry.ts`, read by `src/rom/parry.ts`).

## Movement

The walk is a bob — the sheet has no walking legs — so the fighter really moves
by **dashing**: a slow dash that is free and a fast one that costs ki.

**The dash is RB with a direction, or the direction tapped twice** (owner,
2026-11-30; `dash_home`, `dash_away` in the common states), the taps
up to 12 frames apart (`input/doubleTap.ts`). Its start-up is a window: any
other button in it turns it into what that asks — RB + forward then Ki is the
Kamehameha charged at once, as before. Each costs 5 ki, paid as he flies;
without the ki the free dash runs instead (`dash_fwd`, `dash_back`). A dash may
follow a dash at once: the ki is its only price (owner, 2026-11-30). It is drawn in
the free dash's own poses — its start, its run, its stop on arrival, where the
buttons are live at once — sounds as he takes off (`swing_07`, a kick's swing, lower) and raises dust
behind him as he flies.

- **Forward, the homing dash**: 8 frames, then flown at 6 px a frame straight
  at him, homing on where he is now, and set down close — where his A1 lands
  with the near edge of its box (`stop`, worked out by `npm run states` from
  the fighter's own A1) — or left where he is when already closer, never set
  back. Free at once on arrival: the blow pressed then is A1 landing. Smash
  pressed in its flight is kept, and S1 comes on arrival, from close
  (`dash_home_fly_s`; owner, 2026-11-30). Its body can be hit in flight; down
  + Smash is its answer. Every shot hits it as it would him standing (owner,
  2026-11-30: not through ordinary shots, as the audit had it).
- **Back, the escape**: 4 frames, then flown back a fixed way, about 120 px.
  Only out of neutral, never out of a guard or a reaction: the away teleport
  is that.

No dash in the air (owner, 2026-12-05): there is no fight up there.

**Two dashes that meet clash** (`clashes`, `combat/dashClash.ts`): within 80 px
of each other — past where a homing dash would set him down — both are thrown
back in the dash's stop (`dash_clash`), nobody hit, a spark and a guard's
sound between them.

Measured on Goku: from 224 px set down at 56 in 37 frames, A1 landing from 50;
away 120 px in 24; two dashes clashing at 68 px, each thrown back 52.

**The dash after a body in flight** (owner, 2026-11-30;
`dash_chase`): RB + forward all the while he flies off a blow a vanish could
chase (§5, `flown:1`) — 4 frames, and pressed early it waits there until he
has flown 12 (`flown:12`), lands or is down, so a dash begun at once flies the
same as one well timed rather than arriving before he has gone — then along the ground at twice the homing
dash's speed, stopping at arm's length under him. Arriving holds him still 8
frames (`freezesFoe`), however soon the attacker strikes, so the player sees
the moment is his. On the ground only: where he flies higher than the attacker's own jump
rises (`high`) it stops right under him, 12 px short so he is never passed
and turned round (`dash_chase_under`) — flying up looked wrong, and
afterimages in its place looked like a vanish (owner, 2026-11-30). 5 ki against the vanish's 10: cheaper, and his to land.
Measured on Goku: S1 charged, the dash 20 frames later, A1 landing on him.

## Where the fight happens

**One arena floor, no fight above it** (owner, 2026-10-31). The original's
blows that send the opponent to another part of the arena (Goku's `9f`,
`a0`, `a1`) are wanted, with the flight between the two — but not the ones
that send him up, into a fight in the air: there is no fight in the air,
and there will be none (owner, 2026-11-03; again 2026-11-07, after an estimate
of what the original's flying arenas and moves would take: the arenas 1, 2 and 6
stay out). Its winner's pose, `82`, is
one of two the winner strikes at random; not Gohan's, which does not fit on the
ground (owner, 2026-11-04: off for now, `plan.md`).

**A sender's ways are ours, built on the cartridge's** (owner, 2026-11-07;
`src/arena/ways.ts`). Up (↓ ↘ → X) leads from every floor to Kami's palace;
sideways (→ ← → X) goes round the floors — plains, tournament, ruins, shore —
the way the attacker faces; down (↓ ↙ ← X) leads from the palace to the
tournament or the plains, by the half he stood in. Every other way is closed,
and the blow is only its knockdown. A lighting goes along where the arena has it. Sent up, both come in from below the new
floor; sent down, from above (owner, 2026-11-07; ADR 0081). **Every way is
closed for now** (owner, 2026-11-28): the journeys are off, with no switch or
key, so a sender is only its knockdown (`debug/toggles.ts` says how to have
them back).

**A body in flight keeps one way round** (owner, 2026-11-06). The cartridge
turns the opponent of Flaming Headbutt upside down as he falls and mirrors him every
few frames (`rom.md`). Ours keeps him one way round, head up, on purpose.

**A body being lifted keeps quiet** (owner, 2026-11-06). The cartridge gives Psychic
Lift's victim his voice at each of the two bursts and none at the throw (`rom.md`).
Ours gives him one, at the throw.

**No arena has black shapes in front** (owner, 2026-11-07). The cartridge draws
silhouettes over the foreground of arenas 4, 5 and 7 at double speed (`rom.md`).
Ours leaves them out on all three.

## Where it is going

Once every fighter is ported (the owner, 2026-11-04): close to Budokai 3 and
Burst Limit, much simplified. A vanish attack, strings joined up — a combo, a
launch, a vanish and on — an aura mode. Inspired by them, not copied: a mix
with the owner's own ideas ([`inspiration.md`](./inspiration.md) says what
those games do). None of it is settled in detail; what comes first:
[`plan.md`](./plan.md).

## Open

- `stun` — a blow that holds the opponent long enough for something else; and a
  hit type for ki blasts.
- Deferred, not rejected: an offensive vanish after one's own smash, a throw, an
  aura burst, transformation, a taunt, and forward/back variants of the
  rush.
- The CPU, and whether a second human ever plays — the second decides how
  forgiving the scaling has to be, which is tuning, not structure.
- What a first playable game is: which fighters, arenas and modes, and whether
  a story mode or local two players come first.
