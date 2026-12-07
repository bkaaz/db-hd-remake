# CLAUDE.md

Guidance for Claude when working in this repository.

## What this project is

A browser-based fan **remake of _Dragon Ball Z: Hyper Dimension_** — a 2D
versus fighting game originally released on the **SNES / Super Famicom in 1996**
(developer TOSE, publisher Bandai). This is a **non-commercial fan project**.

Written in **TypeScript**, rendered in the browser with **PixiJS v8**, bundled
with **Vite**. Goal: a fighter that *plays well* using the original HD sprites;
exact fidelity to the original's mechanics is secondary.

## Working style (important)

The project owner wants to go **slowly and deliberately**:

- **Do not guess. Ask about everything.** When a design or scope decision is
  unclear, ask rather than assume — especially details about the original game's
  mechanics, roster, or feel.
- Prefer small, reviewable steps over large jumps. A phase may be split into
  smaller slices (e.g. D1 = engine, D2 = editor) — propose the split and wait.
- **Never commit on your own.** The owner reviews changes first. Make and verify
  the changes, then stop — commit and push only when the owner explicitly says
  to (owner, 2026-12-04: committing every change unasked was tried from
  2026-12-03 and dropped — decisions that changed by the minute left a trail of
  commits).
- The primary conversation language with the owner is **Polish**. Code,
  comments, commits, and docs are in **English**.
- **Record a settled piece of architecture as an ADR** — `docs/adr/NNNN-title.md`,
  one decision per file, **one screen**, opening with a `Status:` line that names
  the dates and anything it replaces. The number is an id, not a date: assigned in
  the order ADRs are written, never renumbered, never reused. Keep the affected
  doc (`data-format.md`, `entity-editor.md`, …) in sync in the same change.
  - **The conclusion and what was rejected — not the reasoning.** An alternative
    nobody took is the one thing no code and no memory can recover. How a problem
    was *found* belongs in the commit message.
  - **Not a plan, and not the code.** What is still to do is `plan.md`. How a
    thing is built is its file, and the entry points at it: if a doc comment
    already says it, the ADR does not. A field or a reader added while porting
    a move is code, not a decision.
  - **An ADR follows the code it describes.** Removing or replacing what one
    records, `grep docs/adr/` for it and rewrite the entry in the same change —
    or delete the file when nothing of it holds any more. What it said before is
    in git; the `Status:` line says when it changed.
  - **One shape, one declaration.** The code is the source of truth only while
    something enforces it, so a shape shared by two programs is one type, under
    one `tsconfig`, not two declarations that agree by hand.
  - **`docs/adr/` is the engine, its data and its tools.** How the docs
    themselves are written belongs here in `CLAUDE.md`, not in an ADR.

  **Rejected, so none of it comes back:** an append-only record whose entries are
  never edited or deleted (by 2026-11-18 it held 95 ADRs, most describing code
  that had since changed, and was cut to 18), archiving the record by month or by
  topic (splits on a dimension nobody searches by, and gives `grep` two paths),
  ADR files without a size cap (a file invites sections), and keeping a
  `decisions.md` beside `docs/adr/`.
- **A living document names the file or the command, never the count.** How many
  frames the sheet has, how many states a fighter has, how many clips were cut —
  another file owns each of those and will change it without telling the doc.
  Point at that file, or at the command that prints the answer. A **dated** record
  is the exception and may state a fact as of its date: that is what an ADR's
  `Status:` line and a commit message are for. The test is the word *now* — in a
  living doc it is a promise nobody keeps, and in a dated one it is a lie about
  when the sentence was written.
- **An ADR is not a substitute for asking the owner.** He answers in one
  sentence what a search of `docs/adr/` answers wrongly — an ADR records what was
  true when it was written, and the combat system is deliberately unsettled.
  **Gameplay decisions go to `combat.md`**, which is edited, rather than to a log,
  which is appended to: a provisional thing is not log-shaped.
- **`docs/glossary.md` is one line per term plus a pointer** — never a second
  copy of the design doc. A term whose field or file is renamed gets renamed
  there in the same change; a new concept gets one line, not a section.
- **The queue is `docs/plan.md`, and finished items are DELETED from it** — in
  the same change that finishes them, not later. It is the *only* file that
  lists work to do; the reasoning goes to `docs/adr/`, the timing is in git.
  No other doc grows a to-do list. A queue that only shrinks cannot drift.
- **Write bugs down in `docs/bugs.md` the moment you notice one** — no need to
  ask, and no need to fix it there and then. Noticing and fixing are separate
  acts: a fix smuggled into unrelated work is a fix nobody reviewed. Mention the
  new entry when handing the work back, and offer the fix as its own change.
  Deleted from the file in the same change that fixes it. The owner writes there
  too. It is a list of what is broken, not a queue — `plan.md` stays the only
  place that says what is next.
- **The cartridge's logic is read from its code first** (`npm run dis`,
  starting from `rom.md`'s "Where to start a search"); a Mesen recording only
  confirms a reading or answers what the code search could not (ADR 0090).
- **What the cartridge reveals goes into `docs/rom.md` as soon as it is
  confirmed** — an address, a table's layout, what a field means, a guess
  marked `?`. It is a map, not a diary: no dates, no how-it-was-found (that is
  the commit message), and a wrong reading is corrected in place, since it is a
  living doc rather than an ADR. Short entries; a field that code reads gets
  its address in that code instead (`FIGHTER_FIELDS`, `src/rom/*.ts`).
- **Editor and engine co-evolve:** every phase is a vertical slice — data model
  + editor + engine + verification. See `docs/entity-editor.md`.

## Running the app (look for it before starting one)

The project runs inside an `sbx` sandbox; the owner views it from his own
browser through a published port. The game and the editor share one server:

| What | URL |
|---|---|
| Game | http://localhost:5173 |
| Entity editor | http://localhost:5173/tools/entity-editor/ |
| Open assets (candidates, `docs/open-assets.md`) | http://localhost:5173/tools/open-assets/ |
| FX lab (an effect of `src/fx/` over an arena and fighters' drawings, its look saved to `data/fx/`) | http://localhost:5173/tools/fx-lab/ |
| Aura lab (a fighter's small aura worked out from his drawing, `src/fx/aura.ts`; styles in `data/fx/auras.json`) | http://localhost:5173/tools/aura-lab/ |

- **Look for a running server first**: `localhost:5173` in the sandbox, then
  the owner's at `host.docker.internal:5173`. Use whichever answers.
- **If none answers, ask before starting one.** Once he agrees:
  `npm run dev -- --host 0.0.0.0` in the background, log to
  `logs/dev-server.log` — `0.0.0.0` so the owner can publish the port
  (`sbx port publish <sandbox> 5173:5173`).
- **Never restart or kill a server you did not start.** If one is unreachable
  or behaves oddly, **say so and ask** — do not "fix" it by launching another.
- `npm run typecheck` and `npm run build` are free to run at any time; do run
  them before handing work back.

## Verifying changes

**Playwright is allowed without asking** (owner, 2026-11-04), against the servers
already running: load a scene by its URL and let the game's own dummy play, then
read `logs/session.log` or take a screenshot. It still cannot judge timing or feel
from a synthetic keypress — seconds of latency — so a move is played by the dummy,
never by keys, and how a thing feels stays with the owner. **The original is played
the same way**: `npm run original` (ADR 0090). **A check's setup is its
address**: who plays each side and with what script (`c1`/`c2`, `s1`/`s2`),
where each starts (`at1`/`at2`; `debug/control.ts`). The dummy's timelines
(`data/dummy-scripts.json`) and the AI's scripts (`data/ai-scripts.json`) are
Claude's to write and rewrite for a check (owner, 2026-11-28); a check that
has to wait on the fight is an AI script, never conditions in a timeline.
Check a move yourself before handing it over rather than asking the owner to
record it.

After a change, run typecheck/build **and `npm test`**, then say what you checked
and **offer what is left** (the first is the default):

1. **No check** — the owner already sees it works, or trusts the change.
2. **The owner tests** — hand over a short list of concrete things to look at;
   they send screenshots only if something is off.
3. **A recording** — ask the owner to press `L`, do the specific thing, press
   `L` again, then read `logs/session.log`. **Prefer this to any browser
   automation for anything about combat**: it is the only way to see *why* the
   engine did what it did, it costs the owner ten seconds, and unlike a
   screenshot it survives being reasoned about. Say what you want them to do —
   "land the medium string on a standing opponent" — not "record something".
4. **Playwright smoke check** — page boots, console clean, one screenshot.
5. **Full Playwright scenario** — describe the scenario before running it.

**Ask for a recording whenever a question is about behaviour rather than
appearance.** "Does the chain fire", "was the input eaten", "why did the third
hit miss", "how many frames was he free" — all of these are in the log and none
of them are on a screenshot. It records **events, not frames**: every state
change, every blow, every press entering or leaving the buffer, each line
carrying both fighters and the gap since the previous line. See `src/log.ts`.

### Unit tests — how pure logic gets verified

Pure logic (the state machine and its validator; later the input buffer and
collision resolution) is written free of PixiJS so it can be tested in Node.

- **`npm test`** (Vitest, `*.test.ts` next to the source) — run it after any
  change to that logic, and before handing work back.
- **Tests live in the repo. Never "verify" logic with a throwaway script in a
  temp directory** — that checks the code once, by eye, and leaves nothing
  behind that can fail later. If a check is worth running, it is worth
  committing as a test.
- Assert on behaviour, not on logs. A test that cannot fail is not a test:
  when adding one, confirm it fails against a deliberately broken version of
  the code before keeping it.
- New pure logic ships **with** its tests in the same slice, not "later".
- What tests do **not** cover: how anything looks, animation timing, feel. That
  stays with the owner (see above).

## Authoring content: compute it, don't reason about it

- **Anything derivable is computed by a script**, never worked out by hand or
  by eye. A fighter's drawings, frames, animations, boxes and objects came out
  of the cartridge (`npm run rom -- export`, ADR 0017, ADR 0090) —
  deterministic, identical every time. **Every `npm run rom` command writes
  beside `data/`, under `logs/rom/data/`, never over it**: ours are by hand
  since the port's end, and what the cartridge says is taken over by hand.
  Never pull `frames.json` into context to do arithmetic.
- **Never guess which pose is which** when it matters: render `npm run sheet`
  and look, or ask. A wrong frame is a silent, expensive mistake.
- **Separate what was *computed* from what was *guessed*** when reporting, and
  mark a guess `?`.
- **Do not block on approval** for this kind of work — the owner verifies on
  their own schedule.

A move of the cartridge's fighters is ported with the **`port-move` skill**;
a fighter's rush and Smashes are tuned with the **`port-rush` skill**.

**Effects are the cartridge's** like every other picture — a spark, a burst, a
beam's head are its objects, drawn from the ROM (ADR 0090).

## Writing code: it has to be readable by a person

The owner is reading this codebase to learn it, not skimming it. Code that needs
a paragraph of explanation before it makes sense is code that is wrong here, even
when it works.

- **A file has to fit in one head.** Past ~150 lines, ask what the second thing
  in it is and give that thing its own file. Length is the symptom; doing two
  jobs is the cause.
- **The name says *what*, the comment says *why not*.** A comment earns its
  lines by what it prevents. State the conclusion once, not the reasoning three
  ways — past ~4 lines on a field or a function you are usually saying one thing
  over. **Open with what the code cannot say**: if the first sentence
  paraphrases the signature or the line below it, delete that sentence. A file
  header says what the module owns and why it is separate; it is not a history.
  Self-documenting names cover *what*; they can never cover what was rejected.
- **`main.ts` is the loop and the wiring, nothing else.** Every rule of the game
  lives in a module named after what it decides.
- **A module owns one thing** and exports it plus the handful of functions that
  work on it — never a drawer of unrelated helpers.
- **State that belongs together travels together.** Prefer a small object that
  owns its state and exposes two or three calls over a function taking eight
  arguments that the caller has to keep in sync.
- **A value lives beside its only user.** No `constants.ts` — a shared home is
  only for what two modules must *agree* on. A constants file collects values
  away from the code that gives them meaning.

## Tech stack

- **Language:** TypeScript (strict mode)
- **Rendering:** PixiJS v8 (WebGL 2D) — game runtime only
- **Editor:** plain Canvas 2D + TS (no PixiJS)
- **Build/dev server:** Vite · **Package manager:** npm
- **Assets:** every picture and sound of the original is read from the
  player's own ROM in the browser (ADR 0090); only what the cartridge lacks
  comes from an open pack, committed with its licence (ADR 0096)

## Commands

```bash
npm install       # install dependencies
npm run dev       # game dev server (5173) — normally already running
npm run editor    # entity editor alone (5174); the game's server serves it too
npm run build     # typecheck + production build
npm run typecheck # typecheck only
npm test          # Vitest, run once (npm run test:watch to keep it running)
npm run which -- <entity> fl30 la187
                  # what a blow in the shorthand points at: its hit type,
                  # the animations (moves) that play that frame
npm run blows -- <entity>
                  # every blow: its type spelled out beside its own damage
npm run chains -- <entity>
                  # what cancels into what, and how many frames of margin each
                  # link has — the instrument for tuning frame data
npm run basics    # each fighter's basic blows (b_<name>) written into his
                  # animations.json from his basics.json; a test fails until
                  # it is run after a change
npm run sheet -- <entity> --frames 0-30
                  # labelled contact sheet into preview/ (gitignored)
npm run rom -- frame 4a
                  # a drawing read straight from the cartridge, into
                  # preview/ (frames: draw all, tiles: every tile set;
                  # move 92: the animation script a move plays;
                  # export: goku's frames.json and animations.json,
                  # into logs/rom/data/ — ADR 0017)
npm run rom -- port a5
                  # all the cartridge says about one move, per part of its
                  # animation — what its states are written from
npm run rom -- object a 15 32@6c00 80
                  # an object's frames into preview/, from the resources
                  # loaded where the game loads them — to look at
npm run rom -- roster
                  # every fighter of the cartridge; any reading command
                  # takes --fighter <name> (port, move, frame…)
npm run rom -- commands --fighter vegeta
                  # his command table as a commands.json, as the
                  # engine matches it (src/input/command.ts)
npm run rom -- export --fighter vegeta
                  # another fighter's sheet, frames and animations only
npm run states    # every fighter's states.json from our files: the
                  # common states (data/template/), his overrides.json,
                  # specials.json and rush.json — after any change to
                  # them; a test fails
                  # until it is run. No cartridge. Names a copy in his
                  # replaces whose common state changed since; once looked
                  # at: npm run states -- --accept vegeta smash
npm run rom -- states --fighter vegeta
                  # where the cartridge's numbers differ from his states
                  # and attributes, printed, never written; --all for all
npm run rom -- draft --fighter cell
                  # a first specials.json and his objects from the reports
                  # (ADR 0038)
npm run rom -- export --all
                  # goku and every fighter with states, exported again;
                  # then diff -r data logs/rom/data says what differs
npm run rom -- objects [logs/objects-rec.txt]
                  # a recording of the object slots read back: each
                  # object's frames and timing, speed, what it becomes
npm run rom -- recorded --fighter vegetto
                  # his objects.json's palettes from logs/objects-<name>.*
                  # (npm run moves -- <name> --objects); --frames takes the
                  # frames from it too, over what the code gave; --dry-run
npm run rom -- code a 3
                  # an object's code read: how long it lives, how it
                  # steps, what it waits on (type, animation)
npm run rom -- todo --fighter vegeta
                  # what is left to read for him: moves on code goku's
                  # states already play are read; the rest, by handler,
                  # the most shared first
npm run rom -- entries --fighter vegeta
                  # the states whose move reads commands ($0F:9EB1)
                  # but lack an entry for some of his
npm run rom -- spawns --fighter vegeta
                  # every move that puts out an object, and how it is
                  # asked for — what to record (ADR 0036)
npm run rom -- grab 9d
                  # a throw's `grab` for its state, from the cartridge:
                  # where each opponent is held, the launch
npm run rom -- hud
                  # the original's HUD as its loader leaves it, into preview/
npm run rom -- portrait vegeta
                  # a fighter's after-fight portrait, into preview/; with
                  # no name every one, side by side
npm run rom -- music 1 --seconds 60
                  # a fight's song as the driver plays it, a WAV into
                  # preview/; with no id every song
npm run rom -- stage 0
                  # a stage's background layers, flat, into preview/; with
                  # no id every stage and rom-stages.png, all on one sheet
npm run original -- volleyball-hit
                  # the original played from a terminal, no window: a scenario
                  # of tools/re/runs/ from its save state in raw/states/, into
                  # logs/run-<name>.txt in record-fight.lua's format (ADR 0090)
npm run arena-fit -- palace day logs/run-stage-palace-f1800.png
                  # an arena against pictures of the original's screen: the
                  # camera that explains each, and how much of it agrees
npm run moves -- vegetto
                  # every move of a fighter played in the original and in ours, and
                  # what differs, into logs/moves/ (ADR 0090); --only a,b, --report;
                  # --far plays his commands with room for a shot to fly;
                  # --close from arm's length, for what a blow that lands opens;
                  # --parry with the opponent's blow coming at a parrying move;
                  # --held a blast command with its button held, for its levels;
                  # --objects records his objects; --against gotenks another
                  # opponent than Goku. Needs Playwright (PLAYWRIGHT=dir)
npm run open-assets -- sounds --like ref.wav --max 0.8 --sheet
                  # the candidate sounds of raw/open-assets/ measured and
                  # ranked, spectrograms into preview/ (docs/open-assets.md)
npm run dis -- 0f:ebfc --x16
                  # the cartridge's 65816 code from that address; find <bytes>
                  # searches — docs/rom.md
```

## Structure

```
.
├── index.html          # the game's page; src/main.ts is its entry
├── src/                # the game and everything it shares, grouped by domain;
│                       #   *.test.ts beside its source. A directory's files
│                       #   say what they own in their headers
├── scripts/            # CLI entry points ONLY, one per npm run command;
│                       #   nothing in the repo imports from here
├── tools/entity-editor/# the authoring tool (Canvas 2D): server.ts is the
│                       #   dev-server plugin behind /api/*, src/ the UI
├── tools/re/           # Mesen 2 Lua scripts that record the original into
│                       #   logs/ (docs/rom.md); runs/ the scenarios
│                       #   npm run original plays
├── .claude/skills/     # procedures loaded on demand (port-move, port-rush)
├── data/               # OUR data, committed: entities/, spawns/, arenas/,
│                       #   hud/, audio/ (docs/data-format.md)
├── docs/               # design notes and decisions (docs/README.md)
├── raw/                # gitignored: rom/ the owner's cartridge (ROM_PATH in
│                       #   .env.local), states/ the save states
│                       #   npm run original plays from
├── preview/, logs/     # gitignored: pictures for a person to look at, and
│                       #   recordings. Nothing reads preview/ back
└── dist/web/           # the build: plays from any static host, given a ROM
```

The directory says *what a file is about*, not whether it runs in the browser.
Two properties the tree no longer shows, and both still hold:

- **PixiJS stays in the files that put things on screen** (`grep -rl
  'from "pixi.js"' src`); the rules, the readers and the sound chip are plain
  TypeScript, which is what lets Vitest run them in Node.
- **Some files never reach the browser**: `sprites/png.ts` and the readers of
  `rom/` that only report exist for the CLI in `scripts/`. They live in `src/` beside the domain
  they belong to. The part of `rom/` that draws is shared: the export writes
  with it and the browser draws with it (ADR 0090).

## Data and assets

- **Naming:** the authored thing is an **Entity** (never "actor", "character" or
  "fighter"). In code, **`EntityDef`** is the loaded definition (textures +
  animations + states) and **`Entity`** is one live instance in the world; two
  Gokus are two entities sharing one `EntityDef`.
- An entity is a **directory of section files** (`frames.json`,
  `animations.json`, `states.json`, …), not one blob. The game reads them
  through Vite's glob (`src/data/files.ts`), so a static build plays with no
  server (ADR 0090); the editor reads them through the dev-server plugin's
  `GET /api/entity` and saves **one section at a time** via `POST
  /api/section` (the active tab decides which). Format:
  `docs/data-format.md`.
- **The player's ROM is the one dependency** (ADR 0090): the browser draws
  every picture and will play every sound from it; `ROM_PATH` in `.env.local`
  stands in for the player's file in development. Copyrighted images and audio
  must **never** enter git history — only code, `data/` and open packs whose
  licence allows it (ADR 0096, `docs/open-assets.md`) are committed.
- **The cartridge is described, never copied.** `rom.md` and comments name
  addresses, layouts, ids and what a field means, quoting an instruction or two
  where a sentence needs it. `data/` holds the numbers the engine plays —
  timings, boxes, damage, commands — re-expressed in our own format. Never a
  listing of its code, a dump of its bytes, or any picture, sound or text of the
  original.
  `npm run dis` prints to the terminal; `preview/` and `logs/` are gitignored. A
  test that needs the cartridge reads `ROM_PATH` and skips without it; a test of
  a reader builds its own few bytes.

## Current status

The **Entity Editor** shows each entity's sheet as the ROM draws it, edits
animations (timed steps, hit/hurt/push boxes), auditions the game's sound bank,
and draws the cancel graph read-only; the **game** loads
an entity and runs it as a **state machine** from `states.json`.

Every fighter is read out of the owner's cartridge (`docs/rom.md`, ADR
0017, ADR 0090) — the original's drawings, animation scripts, boxes and objects,
with states written after the original's moves — and drawn from the ROM in the
browser (ADR 0090). The hand-built `goku_old` is gone; git keeps him. A blow names how it is taken — flinch,
stagger, knockdown, or a juggle if it catches a falling body — pauses the game on
contact, pushes the defender back, costs health, leaves a spark where
the boxes met and makes a noise. Damage and hitstun both decay through a combo,
and a budget of two re-launches closes the uppercut loop.

**There is still no round.** Behind the debug scene's intro switch the fight
opens with both intros and READY, FIGHT!; behind its KO switch a fighter whose
health runs out is knocked out and the other strikes his pose, and any button starts the
same scene again — no second round, no second screen. That, and a second
player, is what the game is missing before it is one.

**What is next: `docs/plan.md`** — the queue, and the only one. Why the engine is
shaped as it is: `docs/adr/`.
