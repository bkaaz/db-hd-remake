# Audit 2026-11-29: the rush, the Smashes, the dash

**Temporary.** A conversation with the owner about how the fight feels — the
rush's tempo, what each Smash is for, how a fighter closes the distance —
written down for the session that implements it, which takes what it needs
into `combat.md`, `plan.md` and `glossary.md` and deletes this file. Nothing
here is a rule until it is there.

**For the implementing session.** The owner decides while implementing
(owner, 2026-11-29): what is marked "owner, 2026-11-29: agreed" is the
direction he took in the conversation, not a final rule; everything else is
a proposal with its reasons. Numbers are starting points for the balance
tab. **Animations are the owner's to pick** in the editor; the names here
are candidates read from the data, which shows frames, reach and height but
not the look. The problems found, in short:

- the rush is twice as slow as BL's, by the cancel waiting for the hit box
  (§1);
- a stopped rush leaves +6 to +16 and loops into R1 forever (§10);
- the damage is either most of a round from one opening (scaling off,
  today) or worthless for every resource (scaling on) (§8); subtracted
  defence eats light blows; everything counts hits, not blows;
- Smash alone is a forced move; the tap and the charge of S must differ
  (§3); back + Ki loses the launcher its follow-up (§4);
- nothing closes the distance fast (§5);
- the chase's three a combo are long and add little (§9);
- nothing stops the stun between combos (§10). Read with
[`audit-2026-11-28-burst-limit.md`](./audit-2026-11-28-burst-limit.md), whose
Burst Limit (BL) numbers it uses. Numbers marked `?` are from memory, not a
source.

**Inspiration, settled** (owner, 2026-11-29): the **tempo** of Dragon Ball
FighterZ (DBFZ), which is also 2D, with a jump and a crouch; its **dash**; the
**mechanics** stay Burst Limit's and Budokai's. DBFZ has mechanics the owner
does not want; take its pace, its 2D layout lessons and its dash, not its
system.

## 1. The rush is slow — measured

Frames from the data (`animations.json`, `rush.json`), 60 a second:

| Goku | R1 `b_qk1` | R2 `b_qk2` | R3 `b_qk3` | R4 `b_qk4` |
|---|---|---|---|---|
| start-up | 5 | 8 | 9 | 6 |
| hit box out | **10** | **10** | **10** | 15 |
| recovery after it | 4 | 4 | 10 | 25 |

| Gohan | R1 `b_bk1` | R2 `b_bk2` | R3 `b_bk3` | R4 `b_bk4` |
|---|---|---|---|---|
| start-up | 6 | **12** | 6 | **12** |
| hit box out | 6 | 6 | 6 | 6 |

**Hit to hit is ~26 frames (~430 ms) in ours, ~11–12 (~190 ms) in BL** — X1 →
X2 → X3; X3 → X4 is BL's one slow beat, ~19 (~320 ms). Ours is about twice as
slow. **The hitstun is not the cause**: a rush blow's is 26 frames in both
(BL's one-blow reel, 430 ms). Our gap simply fills it. Where the 26 go:

- 8 the hitstop (`flinch`, `data/hit-types.json`);
- **~10 waiting for the hit box to go** — the cancel opens only once the last
  hit box is gone (`cancelWindow`, `combat/swing.ts`; `combat.md`, Chaining),
  hit or miss, so a blow that landed on its first active frame still plays
  out its other nine;
- ~8 the next blow's start-up.

## 2. Rules for a faster, longer rush (proposal)

The owner wants it faster and probably longer, from what the fighters
already have: their sprites and the cartridge's animations, cut into blows.

1. **Cancel on hit** (owner, 2026-11-29: accepted, to be tried in the game).
   A blow that **landed or was blocked** may be cancelled from the frame its
   hitstop ends; one that **missed** keeps today's rule, the whole swing seen
   before the next. One place: `cancelable` in `src/entity/states.ts`
   (~line 1625), plus `cancelWindow` / `chains.ts`, which compute the windows
   statically for `npm run chains` and `npm test`. Expected: hit to hit ~16
   frames (8 hitstop + ~8 start-up) without touching an animation. It also
   answers `combat.md`'s open "what punishes a string thrown at nothing":
   a miss is slow, a hit is fast. DBFZ plays so — the next press is made
   as the blow lands (dashfight guide).
2. **A rush blow's start-up: 6 frames or less, R1 5 or less** — BL's lands in
   ~6. A slower one goes to the end of the string or out of it. Gohan's R2
   and R4 (12) fail this: cut their wind-ups (`durs` in `basics.json`) or
   pick other blows.
3. **Hit to hit: ~12–16 frames**, with **one slow beat** allowed, as BL's
   X3 → X4 (ta-ta-ta… ta) — a heavier blow late in the string gives the rush
   a rhythm; more than one makes it slow again.
4. **Short active frames, 4–6.** With cancel on hit they no longer delay a
   hit, but a 10-frame hit box is still dead time on a block and a miss.
5. **Hitstop by weight**: rush blows lighter, ~5–6 (from 8), enders keep 12.
   The contrast reads as speed more than speeding everything up. To try on
   the balance tab's hitstop scale first (`ui/tuning.ts`), then as
   `rushHit`-style types in `hit-types.json`.
6. **Longer: 5–6 presses** (BL's is 5; ours is 4). More presses rather than
   blows of several hits; a blow of 2–3 hits is a per-fighter flavour, not
   the rule.
7. **Less damage a blow** (owner, 2026-11-29: more hits, smaller damage).
   Today 25–29 a blow against 400 health with scaling off: four blows and an
   ender ~135, a third of the bar from one opening. Faster and longer, that
   must come down. **Before more hits, decide what counts per hit**: ki (+3
   a rush blow, `combat/kiGain.ts`), fatigue (+2), the combo counter and
   scaling all count hits, so twice the hits would be twice of all of them.
   Proposal: ki and fatigue from **damage**, so how a blow's damage is split
   into hits changes nothing else.
8. **Hitstun stays 26** — BL's. A faster cadence leaves a wider margin, which
   scaling (§3 of `combat.md`) can spend; the combo-window bar (§6) shows it.
9. **Reuse, cut, do not scale.** A blow is cut from an animation the fighter
   already has (`basics.json`: `from`, `steps`, `durs`), each closed by his
   stance. **To make one faster, shorten its held frames (`durs`)**, not the
   rush's tempo (`rushTempo.ts`), which slows the drawing evenly and looks
   worse; the tempo stays the panel's way to try.
10. **Every blow steps forward enough to keep the next in reach.** Five or
    six blows push the opponent further than four; a step that does not
    match the push leaves R5 swinging at air. `npm run chains` should say
    the distance as well as the frames.
11. **No directions inside the rush** but the enders' (owner, 2026-11-29): in
    2D forward or back is held all the time out of habit, so a direction
    would pick by accident.
12. **Alternate what is seen** — a punch, a kick, a different arm — so a fast
    string still reads as blows, not a blur. The same animation never twice
    in a row (`combat.md`: a move never cancels into itself).

**What there is to cut from** (frames from the data):

- **Goku**: plenty, mostly his ultimate's quick run (`mae`): `b_78`
  (start-up 4), `b_80`, `b_82`, `b_74w`, `b_116` (5 each, ~19 frames whole),
  `b_110` (10), `b_77` (0, a hit box 16 long), `b_119`, `b_a1`, the Quad
  Kick's four, the knee. Five or six fast blows are there.
- **Gohan**: fewer — the Bakuretsu's four (`b_bk1`–`b_bk4`), `b_9a` (5),
  `b_zk`. His rush needs `durs` cuts more than new blows.
- **Moves nothing leads to any more** (no state transitions to them):
  Goku's Double Punch `ma7` (start-up 6, steps forward), Double Kick `ma2`
  (4, steps), Knee Slash `ma4` (4, 10 whole), Spin Kick `ma6` (24, a jump),
  Side Slash `ma8` (44, too slow), his senders `a0`, `a1`; Gohan's Knee
  Slasher `ma4` (16, then **4 px a frame for ~37 frames — a ready-made
  dashing blow**), Triangle Illusion `maa` (49), Rushing Uppercut `ma2`, his
  senders. With every journey closed, the senders are free animations.

### Choosing the blows — the owner's, in the editor

**The proposals below are candidates read from the data, not picks** (owner,
2026-11-29): the data gives frames, reach and the hit box's height, not the
look, so the owner chooses in the editor with its preview. What the choice
has to meet:

- rules 2–6 and 10–12 above: start-up, one slow beat, short active frames,
  reach kept, alternation;
- **a rush blow never plays an ender's animation, nor one that looks like
  it** — the player must tell R2 from S at a glance. Found on the proposals
  below: Goku's A had `b_74w` (his stun, S) at R2 and `b_80` (his ↓ S) at R4;
  Gohan's R2 cut (77 → 82) is the pose of his stun `b_bk2s`. Where a blow and
  an ender share a pose, the ender takes the longer, heavier version (its
  whole wind-up, its charge pose) and the rush the short one;
- an overhead (§4) **slow on purpose**, ~20+ frames of start-up — a fast one
  cannot be seen and is unfair; Goku's Spin Kick (24) is the right kind.

### Goku's rush, candidates

His blows to cut from, from the data (frames; reach and height of the hit
box in sprite px, his body ~78 high). Which limb each is was judged from
the boxes, not seen — **to check by eye on the panel**.

| blow | start-up | out | recovery | reach | height | note |
|---|---|---|---|---|---|---|
| `b_78` | **4** | 6 | 8 | **67** | middle | the kick of today's R1, its box shorter |
| `b_74w` | 5 | 5 | 4 | 49 | middle-high | |
| `b_82` | 5 | 6 | 9 | 63 | **low** | |
| `b_80` | 5 | 6 | 9 | **44** | **high** | short |
| `b_116` | 5 | 6 | 8 | 45 | high | the Quad Kick's third, cut (29 → 19 whole) |
| `b_89` | 10 | 8 | 4 | 40 | middle | the Quad Kick's second's pose |
| `b_119` | 5 | 10 | 18 | 43 | high | the Quad Kick's last, without R4's wind-up |
| `b_qk1_knee` | 0 | 8 | 4 | 32 | middle | today's close knee |

Several of the ultimate's quick-run blows (`mae`) are **faster cuts of the
Quad Kick itself**: the rush keeps its character and loses the dead frames.

**A — six presses (recommended):**

| | blow | height | start-up | damage |
|---|---|---|---|---|
| R1 | `b_78` | middle, long reach | 4 | 7 |
| R1c | `b_qk1_knee` | close | 0 | 7 |
| R2 | `b_74w` | middle-high | 5 | 7 |
| R3 | `b_82` | **low** | 5 | 8 |
| R4 | `b_80` | **high** | 5 | 8 |
| R5 | `b_89` | middle, **the slow beat** | 10 | 9 |
| R6 | `b_119` | high, heavy, sends him off | 5 | 11 |

- Sum 50, §8's rush budget.
- Rhythm with cancel on hit and a hitstop of 6: 11 frames hit to hit, R4 → R5
  16 (the slow beat), R5 → R6 11 — "ta-ta-ta-ta… ta-TA"; ~64 frames (~1.1 s)
  from the press to R6's hit for six blows, against ~83 today for four.
- Heights alternate (middle, high, low, high, middle, high), so a fast string
  reads as blows.
- To check: **R4's reach**, 44 — if the step does not carry him there after
  three blows, swap it with `b_116` (45) or move it to R2; **R5's look** — if
  `b_89` reads too like the rest, the Quad Kick's R4 wind-up may be the slow
  beat instead.

**B — five presses, nearer today's Quad Kick:** R1 `b_78`, R2 `b_74w`, R3
`b_116`, R4 `b_89` (the slow beat), R5 `b_119`; 9, 9, 10, 10, 12. Changes less
of what was accepted; all high and middle, a shorter string.

**Without his enders' animations** (`b_116` → S, `b_74w` S, `b_80` ↓ S, all
accepted), what is left for the rush is fewer poses — a five-press variant:
`b_78` (middle, 4), `b_82` (low, 5), `b_77` with a few frames of stance
before it (the knee, ~4, reach 32 — short), `b_89` (the slow beat, 10),
`b_119` (heavy, 5); 9, 9, 10, 10, 12. Still longer and lighter than Gohan's.

### Gohan's rush, candidates

Fewer blows than Goku, but clear families — the same sprite frames recurring
across his animations (judged from the boxes, not seen):

| frames | where | reach | height | reads as |
|---|---|---|---|---|
| **76** | the Bakuretsu, `b_bk1`, `b_bk3` | 45 | middle | a straight punch |
| **82** (wound up by 80, 77) | `b_bk2`, `b_bk4` | 54 | middle | the second, heavier punch |
| **85–95** | `b_a0` (his → S today) | **72** | middle | the long kick |
| **97–100** | `b_a2` (his ↓ S today) | 38 | middle-high | the close uppercut |
| **110–114** | `b_9a` | 37 | a tall box | a pose of its own `?` |
| **122–127** | `b_zk` (his Smash alone today) | 38 | **his whole height** | the Zankuu Kyaku, a spinning kick |
| 104 | `m95` | 67 | **low** | already ↓ + Attack, the sweep |

His identity is the **Bakuretsu's flurry of fists**. Its slow blows (start-up
12) are mostly frames 80 and 77 before the punch 82 — cut them, no new
animation needed. With Smash alone becoming the stun and the knockdown
(§3), **the Zankuu Kyaku is free**: his showiest blow, for the rush.

**A — four presses, fewer and heavier (recommended):**

| | blow | start-up | reach | damage |
|---|---|---|---|---|
| R1 | `b_bk1` (76) | 6 → **5** trimmed | 45 | 11 |
| R2 | **a new cut**: 77 for 4 frames, then 82 | **4** (12 today) | 54 | 12 |
| R3 | `b_9a` (110–114) | 5 | 37 | 12 |
| R4 | `b_zk` trimmed, heavy, sends him off — **the slow beat** | 10 → ~8 | 38 | 15 |

- Sum 50, Goku's, over four blows against his six.
- Rhythm 10 / 11 / 14 frames hit to hit, "ta-ta-ta… TA", ~0.7 s in all: Goku
  buries him in blows, Gohan hits hard — the character the owner wants from
  different lengths.
- To check: **R3's and R4's reach**, 37–38 — after two pushing blows they
  may fall short; he needs a stronger step (rule 10), else R3 becomes the
  punch 82 (54). **R3's look**: `b_9a` has a pose of its own and a fast
  start-up, but nobody has looked at it yet.

**B — five presses, a flurry:** punch 76, punch 82, punch 76, the long kick
85–95 (the slow beat; its reach 72 wins the distance back), the Zankuu
Kyaku; 9, 9, 10, 10, 12. **A conflict**: the long kick is his → S today
(`b_a0`, his chase's and his counter's too), and → S would look like R4. B
holds only if → S takes another blow.

**Critical:**

- **His whole rush is at one height**, the middle; his only low blow is the
  sweep, every fighter's ↓ + Attack. Goku mixes heights, Gohan strikes one
  spot — a character too, but a fast string of his blurs more easily; the
  change of pose (R3, R4's spin) is there to make up for it.
- **His Smashes follow**: S (the stun) may take today's stun of his,
  `b_bk2s`, a punch; then **← S is free** for his own move from §4's roles —
  the **Knee Slasher** (`ma4`: a hit box out 38 frames, 4 px a frame, frames
  85–89) as the dash-in.

**What can be tried before any code**: the panel has **four slots** (`RUSH`,
`combat/rushSlots.ts`), and cancel on hit is code — so only R1–R4 from the
new blows, for their look and reach, not yet the tempo. R5, R6 and cancel on
hit are the implementing session's.

## 3. The Smashes — four of them

Three with a direction and Smash alone. The owner finds Smash alone forced
today (Goku's hop, `lift`, much like S3). **Proposal** (owner, 2026-11-29:
agreed but for the tap of S, still open):

| input | tap | charged | why |
|---|---|---|---|
| **S** | **floors him** (knockdown; owner, 2026-11-29) | **stun** (`crumple`), one of the combo's two extensions (§9; it was once a combo); its top breaks a guard | the easiest input gets the strongest tool, its price the time held; a charge begun in a combo already starts at the first level, so in a rush the stun is "a short hold" |
| **→ S** | sends him away | sent off across, open to the chase (today's S1) | forward = further from me |
| **↓ S** | **launcher**, and **anti-air / anti-dash** | higher each level | DBFZ's 2H: one blow, two jobs — a combo's way up and neutral's answer to a dash |
| **← S** | **the fighter's own** | his own | one of a list of roles, §4 |
| ↓ S in the air | **spike** into the floor | | DBFZ's j.2H; the same "down" as the chase's RB + down |
| → S in the air | the dive (today's) | | |

- **Tap and charge must differ**, and only the charge stuns (owner,
  2026-11-29). A tap of S that only stuns a little would be dead, as the hop
  is. Proposed: **"let go = the end, hold = it goes on"** — a tapped S
  floors him (the attacker's momentum, `EFFECTS`' old `down` for S2), a held
  one stuns him for a new combo. Each ender then sends him another way:
  away, up, down, or holds him. Rejected for the tap: a heavy blow plus on
  block (a pressure tool nobody can see), an overhead hop (a role for ← S).
- **↓ means up on the ground and down in the air.** DBFZ does exactly this
  (2H, j.2H) and players do not confuse it; keep it.
- The ladder of DBFZ: Smash alone horizontal (5H), down up (2H), down in the
  air down (j.2H) — ours is the same shape.
- **What goes**: Goku's hop as Smash alone (`m9f`, `lift`) and Gohan's Zankuu
  Kyaku there; either may become a ← S.

## 4. Back is the fighter's own — from a list of roles

The owner does not like back + Ki (the upward Kamehameha, Masenko, …) and
means to make it a special of the fighter's own, as ← S (owner, 2026-11-29).
**One rule for both: "with back, each has his own."** To keep eight fighters
from being chaos, **each own move fills one role of a short list** (owner,
2026-11-29: agreed):

- **overhead** — beats a crouch (DBFZ's 6M is universal; ours would be a
  fighter's): Goku's Spin Kick, a jump;
- **anti-air** — beats a jump and a dash;
- **dash-in** — a blow that travels: Gohan's Knee Slasher;
- **multi-hit** — a blow of several hits, for a juggle or a stun;
- **push-away** — space, the blow that ends pressure;
- for back + Ki only: **a shot of a kind** the forward one is not (a beam
  against a volley, a ball, a trap).

**↓ S is every fighter's anti-air already**, so anti-air as an ← S role
doubles it — drop it from ← S's list.

**Candidates from the data** (the owner picks by eye): Goku ← S an
**overhead**, the Spin Kick (`ma6`, a hop forward, kicking down, start-up
24); Goku ← Ki the **Large Ki Blast** (`large_ki`, 5 ki), a big slow ball
against the beam. Gohan ← S the **dash-in**, the Knee Slasher (`ma4`); Gohan
← Ki the **Renzoku** (`renzoku`, 5 ki), a volley against the beam. They
complement: Goku buries him in blows, breaks a crouch, closes space with a
slow ball; Gohan hits hard, comes in with the knee from afar, buries him in
shots. The Knee Slasher beside the dash (§5): the dash only arrives and
costs ki; the knee is a blow, free, slow and blockable.

**Gohan's Smashes, candidates**: S his stun punch `b_bk2s` (the tap floors,
the charge stuns), → S and ↓ S as today (`b_a0`, `b_a2`), ← S the Knee
Slasher, the Zankuu Kyaku to the rush.

The look and the details are his; the mechanics come from the list. Watch:
↓ S losing back + Ki loses its follow-up (the upward shot was the launcher's
payoff); its follow-up becomes the chase or an air blow.

## 5. The dash — closing the distance

What is missing most (owner, 2026-11-29): something that closes the distance
fast. **As DBFZ's Super Dash moves**: a short start-up, then a flight **exactly
as far as it takes** to have him in reach — not a faster walk. It stops in
front of him; the player strikes (owner, 2026-11-29: stops, no blow of its
own), so it never replaces the rush. The engine has half of it: a counter
and a chase already come out "as close as the blow's middle on him"
(`combat/appearAt.ts`); this is the same, flown instead of teleported. It
needs a range limit and an answer: ↓ S, as DBFZ's 2H.

**Which button** (owner, 2026-11-29: his idea, Charge + a direction):

- **forward forward** — the plain dash, free, on the floor (built).
- **Charge (LB, `Q`) + →** — the homing dash, for ki.
- **Charge + ←** — a dash away, for ki: the escape beside the teleport.
- **RB** stays the boost, the chase and the counter in an exchange.

Why not RB (proposed first, dropped): the boost reads RB held on the move's
first frame (`held:boost, !frames:1` in the enders), so RB a frame before S
would start a dash. It can be fixed as the throw is (`throwIn`: the other
button a frame or two late turns the move just begun), but only if the
dash's start-up outlasts that window — fragile, and the owner wants RB as
every move's boost. Charge + a direction has no race: today a walk with LB
held only goes into the charge, and the charge reads nothing but S, so
nothing changes meaning; the direction says what is meant. Its price: who
walks forward and presses LB to charge gets a dash — the charge is taken
standing, a rule to write. Thematically ki is movement, and bursting out of
a charge at him is very Dragon Ball.

### Its numbers (proposed; owner, 2026-11-29: agreed as a start)

What they are measured against: a screen ~256 px wide, Goku's walk 1.5 px a
frame, the plain dash 3; ki 1 a second by itself, 12 charging; a counter and
a chase 10.

| | proposal | why |
|---|---|---|
| **cost** | **5 ki**, half a bar | cheaper than a counter or a chase (10): movement, not a blow; several a round, not all the time. The plain dash stays free |
| **start-up** | **~8 frames** | seen to start — a pose, a flash, a sound: the defender's window |
| **flight** | **~8 px a frame**, nearly three times the dash | a whole screen (~200 px) in ~25 frames, ~0.55 s with the start-up |
| **where it stops** | **at the reach of his R1** | "exactly as far as it takes", DBFZ's: a hop up close, the screen from afar |
| **on arrival** | free **at once**; a press made in flight is kept for it | dash and R1 are one smooth entry; a guard blocks the R1 |
| **homing** | to where he is now, following him across during the flight | or a step back escapes it |
| **ki blasts** | **through ordinary ones; a beam hits him** | the answer to keeping away, as DBFZ's; the Kamehameha still catches him. Fits `plan.md`'s shots that meet and burst |
| **fatigue** | none | fatigue is defence's price, not movement's |
| **spam** | no cooldown | the cost and the answer are enough |

**Why the answer works**: from afar the whole dash takes ~33 frames, longer
than a person's reaction (~15–20) — **beaten from afar on reaction, not up
close**: risk at range, reward close in, as DBFZ's.

**What beats it:**

1. **↓ S**, the launcher and anti-air, hits him out of the flight — the main
   answer, DBFZ's 2H. A body in the dash needs a hurt box.
2. **A guard** blocks the R1 on arrival; the game goes on from there.
3. **The counter** does not arm against the flight — it arms only while the
   opponent attacks, and a flight is no blow — only against the R1 after
   it. Good: a dash sets off no teleports and opens no exchange.
4. **Two dashes meeting**: they clash in mid-air, both thrown back, nobody
   hit — cheap, and very Dragon Ball.

**Without the ki** for it, nothing happens and the charge goes on (rather
than a dash paid in fatigue, which stays defence's).

**The dash away (Charge + ←)**: the same flight back, a **fixed distance**
(~half a screen), **5 ki**. **Not from blockstun or a reaction** — that would
be a free escape from pressure, which is the away teleport's (kept); a
neutral tool for distance, not an escape from a combo.

### The dash after the launcher

**↓ S, then Charge + →, then air blows** — DBFZ's 2H > Super Dash > air string
(owner, 2026-11-29: yes). It gives the launcher back the follow-up it loses
with back + Ki (§4). After a lift there are then two ways on:

- **RB, the chase**: 10 ki, a blow of its own, sure;
- **Charge + →, the dash**: 5 ki, then he must land his air blows himself —
  cheaper, harder.

For this the dash **flies up to him** while he is in the air. **Optional**
(owner, 2026-11-29: to see how it plays): the dash following a jumping
opponent in neutral too, not only a lifted one. Begin on the floor only, the
air after the launcher; the neutral air dash after, if it plays well.

**LT and RT stay free** (owner, 2026-11-29): the controls stay simple and
playable on a keyboard. Kept for later: an aura, a transformation.

## 6. A bar of the combo window over the opponent

DBFZ's practice mode shows, over the one hit, how long he is still open to
the next blow (owner, 2026-11-29: wanted). Cheap here: it is the hitstun left,
one number on the defender. First in the debug scene — it is also how cancel
on hit gets tuned — then as an option in a fight. Not in BL, so it fights
none of the inspiration.

## 7. DBFZ — what was found

Sources: the dashfight combos guide (read in full) and a fan mechanics
document written before release (likely dated); Dustloop (403) and the
Fandom wiki (402) refused automated reading. No frame data, scaling or
hitstun numbers in either.

- **Chains**: L > M > H, then S; no going back from H to M or L for most.
  The next press needs no precise timing — pressed as the blow lands.
- **Autocombo**: L mashed — three unique blows, a launch, a Super Dash and an
  air string, for anyone; its third blow continues only on a hit, a miss or
  a block leaves a long recovery.
- **Smash**: 5H horizontal, 2H vertical (the universal launcher, also the
  anti-air and the standard answer to a Super Dash), j.2H down; a Smash
  lengthens the victim's state so a Super Dash can follow.
- **Super Dash** (H + S): homing, through ordinary ki blasts but not beams,
  safe on block; beaten by 2H. Its cost: none `?`.
- **Vanish** (M + H): a bar; behind him with a kick; in a combo it wall
  bounces, the first time only.
- **Bounces**: normally one wall or ground bounce a combo; the vanish adds
  one. Worth weighing against our chase's three a combo — the owner thinks
  three may be too many, not decided.
- **Jump cancel**: nearly any normal that launches cancels into a jump, twice
  a combo.

## 8. Damage and scaling — what there is, what is wrong

The numbers grew while the game was made and were never chosen (owner,
2026-11-29: everything may be rethought). **What there is**:

- Health 400 for everyone; **defence 8–12, subtracted** from every blow
  before scaling (`afterDefence`, the cartridge's rule): Goku and Gohan 8,
  Vegeta, Buu, Gotenks 10, Mr. Buu and Vegetto 12.
- Rush blows 20–28, Smashes 22–32 (Goku's 25, 27, 27, 27; every S 29); a
  charged ender 29 / 36 / 44 / 52 by level, 5 ki a level past the first; a
  chase's blow and a counter's 36; a throw 40; Goku's ultimate (Meteor) 118
  for 30 ki.
- Scaling (`combat/scaling.ts`): each blow of a combo 10% less than the one
  before, **counted in hits**, down to 20% (damage) and 50% (hitstun). **Off**
  (`comboLimits: false`, `data/rules.json`) since 2026-10-29, so the
  cartridge's numbers could be compared — a reason gone for Goku and Gohan,
  whose fight is ours now.

Goku's combos, computed (defence 8), of 400:

| combo | scaling off (today) | scaling on |
|---|---|---|
| rush + tapped S | 95 (24%) | 75 |
| rush + charged S1 at the top | 118 (30%) | 88 |
| … + three chases | **202 (51%)** | 121 |
| rush, stun, rush, S1 top, three chases | **304 (76%)** | **132** |
| the ultimate alone | 110 (27%) | 110 |

**What is wrong:**

1. **Off, one opening is most of a round.** A stun, a second rush and the
   chases take three quarters of the bar from one touch. And a rush with
   chases out-damages the ultimate, so the ultimate has no point.
2. **On, everything paid for is worth nothing.** By the eighth hit every blow
   is at the floor: the stun's whole second rush adds 11, each chase (a bar,
   10 ki) ~6. The resources that make the fight showy are not rewarded.
   Neither setting works; the curve is too steep for long strings and
   absent is too generous.
3. **Subtracted defence fights "more hits for less".** 8 off a 25 is a third,
   off a 52 a sixth; a 12-damage blow against Mr. Buu's 12 does nothing (then
   the floor's 1). The lighter the blows, the more defence eats — exactly
   what the faster rush (§2) asks for.
4. **Hits count everywhere** (§2.7): scaling, ki, fatigue and the counter
   all step per hit, so a blow of three hits scales three times.
5. **The charge's levels are cheap for what they add**: the top is +79% (29 →
   52) for 10 ki, a stun at every level.

**Proposal:**

- **Budgets, not blow numbers.** Pick what an opening is worth and derive
  the blows: a plain rush + ender **~15–20%** of health; with what costs (the
  stun, a charge, chases, a special) **up to ~35–40%**; the ultimate **~30–35%
  alone** (BL's is 36%, `audit-2026-11-28`). Health stays 400 (any number
  works; the shares matter).
- **The rush's total, the same for every fighter** (owner, 2026-11-29: the
  lengths differ, the damage should not): a rush budget split over its
  blows — six light ones or four heavy ones sum alike. Character is the
  rhythm and the reach, not the damage.
- **Scaling per blow of the string, not per hit**, and gentler — e.g. 5–7%
  a blow, floor 30–40% — so a long combo still pays; **a move paid for in
  ki keeps a floor of its own** (e.g. never under 50–60%), so spending at
  the end of a combo is worth it. DBFZ and most fighting games protect
  supers so `?`. Numbers to try on the balance tab.
- **Defence as a percentage** (a few per cent between fighters) or none;
  never subtracted.
- **Scaling on again** once the new numbers are in, for every fighter of
  ours.
- **The stun's second combo** is the reward for the charge: it should be
  worth clearly more than ending — a scaling step that the stun does not
  advance, or resets part of, is the lever (to decide).

### The recommendation, computed

**~15% for a plain combo, ~35% with what costs, 30% for the ultimate alone;
the stun neither advances scaling nor resets it** (recommended 2026-11-29,
for the owner to try). Starting numbers, all for the balance tab, chosen in
the game:

- a rush blow 10 (five of them; a fighter with fewer has heavier ones, the
  sum alike), a tapped S 14, the stun 20, S1 charged to the top 30, a chase's
  blow 18, the ultimate 120;
- scaling **6% a blow of the string**, floor **35%**; a move paid for in ki
  floors at **60%**; the stun's blow takes no step;
- no defence to start with (or a percentage, 0–5%, later); ki and fatigue
  counted from damage.

| combo | of 400 |
|---|---|
| rush + tapped S | 54 (**13%**) |
| rush + S1 at the top + 2 chases | 87 (22%) |
| rush, stun, rush, S1 at the top, 2 chases | 127 (**32%**) |
| the same with 3 chases | 137 (34%) |
| rush, stun, rush, the ultimate | 159 (**40%**), the whole ki bar |
| the ultimate alone | 120 (**30%**) |

Why these shares:

- **~15% plain.** The faster rush and the dash will make openings more
  frequent; at 20% a round is over in 3–4, and the owner wants long, showy
  exchanges. At ~15% a round holds 5–7 openings, room for the chases, the
  counters and fatigue to play.
- **~35% with resources.** 13% against 32% is a gap a player feels — ki
  spent and a charge held more than double the opening — and one opening
  is still at most a third of a round (today 76% with scaling off, a ~3%
  bonus with it on).
- **The ultimate 30% alone, 40% as a combo's crown** for the whole ki bar —
  the jackpot, as BL's (36%): always worth it, and it costs everything.

Why the stun does not reset scaling: a reset gives two whole combos from
one opening — back towards 76% — and makes the stun the only ending worth
taking. Taking no step, with a paid move's floor, starts the second rush at
~70%, enough by the numbers: the stun turns 22% into 32%, clearly worth the
charge.

**The chases, by the numbers**: the third adds 10 (2.5%) for a bar and the
time — an argument for two a combo, as the owner suspects three are too
many. Still open.

## 9. The chase — two extensions a combo

**Today**: RB while he flies off a charged → S, a ↓ S or Smash alone at any
level, a bar each, **three a combo** (`VANISH_LIMIT`,
`combat/smashCharge.ts`), each quicker than the last (`quickens`); RB + down
spikes him, always the last; the one chased may counter a chase's blow, an
exchange (windows 8, 6, 4; a bar and fatigue each). The engine also has a
**relaunch budget of 2** (`RELAUNCH_LIMIT`, `combat/combo.ts`), live only with
the combo limits on — off today.

**Why fewer than three** (owner, 2026-11-29: three may be too many):

- the damage: the third adds ~2.5% (§8) for a bar and the time;
- the victim's time: each chase is a flight, a vanish, a blow and a flight
  again — three are seconds of watching, unless he has the ki to counter;
  with the faster rush and the dash, three would stall the fight again;
- DBFZ: normally one wall bounce a combo, the vanish one more — **two
  extensions**;
- BL: three at most, but **free in Aura Spark** — the aura is where more
  belongs.

### One budget of extensions (recommended; owner, 2026-11-29: agreed)

Instead of a counter each, **a combo has two extensions**, in any mix; the
opener is not one. What is an extension: **a chase (vanish)**, **the stun**,
**a dash after a body in flight** (§5). **In the aura mode, three** (when it
comes). The relaunch budget (`RELAUNCH_LIMIT = 2`) is where it is counted:
widen what counts.

| combo | extensions | |
|---|---|---|
| → S, vanish, vanish | 2 | yes |
| → S, dash, blows | 1 | yes |
| → S, dash, blows, → S, vanish | 2 | yes |
| → S, vanish, dash, blows | 2 | yes |
| → S, dash, vanish, vanish | 3 | only in the aura |
| → S, vanish, dash, vanish | 3 | only in the aura |

Why: **one rule** to learn, not a counter each; **a real choice** — the chase
sure and dear, the dash cheaper and harder, the stun a second rush; **the
damage holds by itself**, a combo with resources never past ~35% (§8)
without tuning each way; the aura raises it to three. Its price: the stun
is no longer "once a combo" by a rule of its own — it is one of the two, a
simplification that changes a rule already accepted.

**The spike ends the budget rather than spending it**: RB + down closes the
combo whatever is left, or nobody would ever take it.

### Where a chase starts

With the Smashes changed (§3):

| from | a chase |
|---|---|
| → S charged (sent off across) | **yes** — the chase across, as today |
| ↓ S (the launcher) | **yes**, beside the dash |
| S tapped (floors him) | **no** — an ending |
| S charged (the stun) | **no** — it opens a new combo, not a chase |
| ← S (his own) | by his role; none by default |
| S in the air (below) | **yes** |

**Where a chase may start, a dash may too** (owner, 2026-11-29): any body in
a flight that can be chased (`chaseable`) can be caught by the dash. The
choice: the vanish, a blow of its own for 10 ki; or the dash, 5 ki, his own
blows after.

### In the air after the dash: Attack hits, Smash sends on

The air has one Attack and one Smash today. For the dash's follow-up
(owner, 2026-11-29): **Attack is an ordinary air blow; Smash alone sends
him further away** — a blow that opens a chase, so a dash can lead on to a
vanish. ↓ S in the air stays the spike (ends), → S the dive. One rule on the
floor and in the air alike: **Attack hits, Smash sends on**.

**Kept**: each chase quicker than the last, the spike as the last, the
exchange of counters — the heart of it. **To check**: the 20-frame dimmed
pause at every counter of an exchange may be too long for the faster fight
— a slider, not a rule.

## 10. Spam — the rush's loop and the stun

The owner (2026-11-29): there is only a short gap between one rush and the
next, and if player two does not react the second goes straight in; the
stun's spam had not been thought through either.

### The rush loops — measured

The advantage left when a rush is **stopped** at each depth — the victim's
hitstun (26) less what the attacker has left of his blow from the frame it
lands (scaling off, so the hitstun never shortens):

| stopped after | Goku | Gohan |
|---|---|---|
| R1 | **+12** | **+16** |
| R2 | **+12** | **+16** |
| R3 | +6 | **+16** |
| R4 (the rush's end) | −14 | +4 |

The fastest R1 starts in 5–6 frames, so **any advantage above that is a
true combo back into R1**: R1 R2, stop, R1 R2, stop… The victim of a reel
is not pushed back (`flinch`, held where he stands) and hitstun scaling is
off, so it is **an infinite loop**, Gohan's worst. Not a gap player two
fails to use — a combo with no way out. BL's advantage is 0 by the third
blow (`audit-2026-11-28`: X X X leaves both free together), so it has none.

### Proposals for the rush

1. **Cancel on hit separates speed from safety** — the key. Once a landed
   blow is cancelled early (§2.1), its recovery is seen only when the
   string is stopped or misses. So **R1 to the last-but-one may be given
   long recoveries without slowing the rush**. The rule: **a stopped rush
   leaves no advantage** — after any blow but the last the victim is free
   no later than the attacker (≤ 0, BL's after X3). Goku's R1 would last ~31
   frames rather than 19, the extra seen only when he stops: stopping costs
   him his recovery. `npm run chains` (or a test) should hold every rush
   blow to it.
2. **The rush's last blow always sends him far**, past R1's reach: after a
   whole rush, neutral. Back in only by the dash (5 ki, beatable from
   afar) or the plain one.
3. **Hitstun scaling on**, the backstop: should a loop survive somewhere,
   each blow shortens the hitstun and the combo falls apart by itself. It
   exists (floor 50%, `combat/scaling.ts`), switched off with the rest.
4. **In reserve, a hard rule**: one rush a combo, a second only after the
   stun — it fits the budget (§9): the stun is the extension that buys a
   second rush. Likely not needed with 1; kept should play find loops.

**Not to block**: going straight in when player two does nothing, as long
as he truly has the first move. With ≤ 0 he can guard, counter on timing or
dash away (Charge + ←); doing nothing is his choice, not a loop — ordinary
pressure.

### The stun across combos

Inside a combo the stun is held by the budget (one of two extensions, §9).
**Nothing holds it between combos.** The danger: S charged **braces**
(blocks every blow for ki, `entity/block.ts`), so no blow stops it; its top
breaks the guard and stuns; a combo; he gets up; charge again — a defender
who guards has no way out.

What answers it already: **a throw** takes a bracing charge; **the counter
on timing** at the moment it is let go (a blow, so a counter arms); **going
away**.

Proposals:

1. **Protection after a stun**: for ~5 s after a stun ends, another stun
   only pushes him, no crumple — with a cue on him (a flash, a colour), so
   both see it. Common in games with a stun `?`.
2. **The guard broken only at the top**, as today: 10 ki and a long hold;
   fatigue is the other way to a broken guard.
3. **"A charge is broken by a throw"**, written as a rule: the throw already
   takes a bracing charge (`combat.md`, The buttons); it is the answer the
   defender must know.

Recommended: 1 and 3; 2 unchanged.

## 11. Decided, open

Decided (owner, 2026-11-29):

- Cancel on hit, to be tried in the game first.
- Inspiration: DBFZ's tempo, its 2D lessons and its dash; BL's and Budokai's
  mechanics.
- Charged S stuns, the tap does not; a tapped S floors him.
- ← S and ← Ki are the fighter's own, each from the list of roles (§4).
- The homing dash on Charge + →, stopping in front of him; Charge + ← away.
- RB stays the boost, the chase and the exchange's counter; LT/RT free.
- The dash follows the launcher up (↓ S > dash > air blows), beside the
  chase; and any body that can be chased.
- Two extensions a combo (chase, stun, dash after a flight), three in the
  aura; the spike ends it; where a chase starts (§9).
- In the air after a dash: Attack an ordinary blow, Smash alone sends him on
  (opens a chase).
- The combo-window bar, debug first.
- Rush lengths differ by fighter, for character; its total damage alike.

Open:

- The damage budgets, the scaling curve, defence (§8): recommended and
  computed, to be tried in the game.

- The dash's numbers (§5): agreed as a start, to be tuned in the game; the
  neutral air dash optional.
- Ki and fatigue per damage rather than per hit.
- The rush's length and its blows, per fighter, from §2's candidates — the
  owner's, in the editor.
- The rush's safety when stopped (≤ 0), its last blow sending far, hitstun
  scaling on; one rush a combo in reserve (§10).
- The stun's protection between combos; a charge broken by a throw (§10).
