---
name: port-rush
description: Tune a fighter's rush (A1–A6) and Smashes (S0–S3) under the new rules — pick and cut his blows, time the string, charge the Smashes, give him back + S and back + Ki — as Goku, Gohan, Vegeta and Vegetto were. Use when the owner asks to do the rush or the S attacks of another fighter, or to change one blow of a finished one.
---

# A fighter's rush and Smashes

The rules are `combat.md` (The buttons); the names are the glossary's: A1–A6
the rush, S0 Smash alone, S1 forward, S2 back, S3 down; X0 Ki alone, X1
forward + Ki (his beam), X2 back + Ki. The owner picks the blows by eye, from
sprite numbers — **ask, never guess which pose is which** (`npm run sheet --
<name> --frames a-b`, then look).

## The files, and what writes what

- `data/entities/<name>/basics.json` — his cut blows, `b_<key>`: a range of
  steps of a move (`from`, `steps`), their `durs`, `hits`, `sfx`, `parts`
  joined, and `stance`, the pose every blow closes on. `npm run basics`
  writes them into his `animations.json`.
- `rush.json` — `picks` (A1–A6 as `rush_1`…`rush_6`, `smash` = S0, `smash_1`,
  `smash_3`; each `anim`, `type`, and `lunge` / `pushes` / `hop`), `charge` (one per
  Smash: `ender`, `stopOn`, `fullCry`, `chargeLight`, `chargeShake`, the
  `chase*` of S1), `back` (S2: his own state), `step`.
- His own back + S, back + Ki, air moves: `specials.json`.
- `npm run states` composes `states.json` from all of it
  (`src/rom/compose.ts`). **X1's charge, its RB and the rush's way into it
  are computed** (`combat/beam.ts`, ADR 0097) — never write them by hand.

The in-game rush panel shows the picks as a line to paste
(`A6=b_zk:lunge3.5`, `A5=b_95:pushes-3`); the owner may hand one over.

## The order of work

1. **Ask the owner which blows**: A1–A6, S0, S1, S3, S2 (back + S), X2. Offer
   a first proposal from his moves when asked ("zrób swoje propozycje").
2. Cut each into `basics.json`, `npm run basics`, pick them in `rush.json`,
   `npm run states`.
3. `npm run chains -- <name>` — every link of the string must hold with a
   margin (a combo, not a guess); `npm run sheet` to look at the cuts.
4. typecheck, build, `npm test` — `kit.test.ts` fails until he has his whole
   kit; `rush.test.ts` checks the links.
5. The owner plays it; adjust timing on his word, one blow at a time.

## Pitfalls already paid for

- **A stance of his own.** Blows close on `stance` — a neutral standing pose
  — or A, A freezes him on a frame that belongs to one blow (Vegeta's 13).
- **A pose of 2 frames where a charge is decided flickers** — the charge
  reads the pose under it. Cut it out of the tap (Vegetto's 143).
- **Tap and charge of a Smash are one blow**, charged on its first pose
  (`stopOn: 0` where the wind-up is the first sprite). A wind-up's last pose
  too short to stop on is an error from `npm run states`.
- **A slide opens badly**: A1 a slide cannot catch a falling body — keep it
  later in the string (Vegeta's A1/A2 moved behind A4); a whiffed slide may
  last (`durs` of its held pose).
- **One lunge mid-string** (`lunge`: px a frame for the wind-up) is what makes
  Goku's rush aggressive; a blow that `pushes` the opponent away wants the
  next to lunge (Gohan's A5 / A6). `pushes` is not inherited by A6.
- **Wider windows come from the pose after the hit** (a few frames on its
  `durs`), not from the window's numbers.
- **The reaction poses**: a blow that launches from the ground shows the
  defender's `blown` / `launched` first pose during the hit pause — if that
  pose lies on the floor he looks floored. A standing hit pose first
  (`m25_hit`, his `overrides.json`); look at it, the boxes do not tell.
- **A multi-hit move spends the relaunch budget once** (`StateMachine.move`) —
  its states must chain by themselves (`animEnd`, `frames:`), not by a button.
- **Every Smash's full charge cries** (`fullCry`, his `line_xx`) — ask which.
- **A chase's blow swings before it strikes**: a move whose swing sound sits
  after its first hit box plays the hit, then the swing (Freeza's and Goku's
  m96). Cut it (`b_spike`: `sfx` onto the wind-up, `quiet` where it was) and
  name the cut in `chaseDownAnim`; `kit.test.ts` checks it.
- **Back + S of his own is free and rests** (`rests: 30`, `restsAs`; no
  `cost`) even where it is a special of the cartridge; one by its command too
  is the same move. The damage beside the others': a back + S 16–26, a back
  + Ki 32 for 5 ki (`combat.md`, back + S and back + Ki).
- **X1 let go of at once has no RB** (Freeza's Jubaku Ha): nothing to boost.
- **A string of his own is the rush, as it plays**: Cell's Suki Combo cut to
  its blows, each with its wind-up, read worse than the string whole — every
  blow a wind-up ~6, the blow 6, its return 4, as Gohan's; hands in turn.
  His stance is the pose his string returns to (Cell's 84), or the stance
  that closes every cut shows as a blow of its own.
- **A cut ends on his stance**: a state that must not show it leaves first
  (`frames:N`), or plays the cartridge's animation, not a cut (Cell's blast).
- **What a move's script or state put out, a cut drops**: put it back on its
  step (`spawns` in `basics.json`), a copy of the object where the original
  lived until its move ended (`endsWithMove`) — Cell's swing's arc,
  Mr. Buu's Powersault's.
- **A blow drawn standing still slides** when the rush steps him in: give
  it a pick that stands (`still`) or moves only while it strikes (`slides`,
  the original's own speed) — Mr. Buu's A1 and A3.
- **A ball forming at his hands** (`endsWithMove`) is his move's: it plays
  through RB, a landing of it ends his move (`shotLanded`), the shot of its
  name throws it — Mr. Buu's Mightiness Bomber.
- **A beam's charge stepping by `animEnd` gets no RB**: the boost times
  the charge in `frames:N` and finds nothing else — write it so (Buu's
  Energy Sphere, 12 a level).
- **A pose with no hit box in the cartridge cannot strike**, however it
  looks: check the boxes before offering it (Buu's 144).
- **A Smash off the floor lands as a jump does** (a charge's `hop`): high
  enough to read, its last pose held until he lands.
- **A beam's head comes out at his hands** (36 px, Goku's): only the head
  strikes, and one further out passes a body touching him; `kit.test.ts`
  checks it.
- **A grab from afar is a hit first** (Cell's Psychic Wave opens his lift,
  a shot's `opens`): nothing that holds from anywhere, through a guard.
- A directed Smash pressed again while it rests does nothing (`aimsIn`) —
  not plain S; nothing to do per fighter.
