# Data format — entity files

The contract between the editor, the scripts and the game. **The shape is not
here**: it is one TypeScript declaration that everything reading or writing an
entity imports, each field explained where it is declared.

| | |
|---|---|
| the file and its sections | [`src/entity/entityFile.ts`](../src/entity/entityFile.ts) |
| `states.json`, its fields and its triggers | [`src/entity/states.ts`](../src/entity/states.ts) |
| `sounds.json` | [`src/audio/sounds.ts`](../src/audio/sounds.ts) |
| `commands.json` | [`src/input/command.ts`](../src/input/command.ts) |

How the engine plays those fields is [`combat.md`](./combat.md), "How the
engine plays a blow". This file says only where the sections live, who writes
them, and what a type cannot say.

## An entity is a directory

`data/entities/<name>/` for a fighter, `data/spawns/<name>/` for what a state
brings into the world (ADR 0014). The game assembles a directory into one
`EntityFile` (`readEntity`, `src/data/files.ts`); the editor through the dev
server's `/api/entity`. Every section is optional, and the game defaults what is
missing.

Every `npm run rom` command writes under `logs/rom/data/`, beside the file it
reads the cartridge for, never over it (ADR 0017): from the port's end our files
are by hand, and what the cartridge says is taken over by hand.

| section | written by |
|---|---|
| `frames.json` | made by `npm run rom -- export` until the port's end; by hand since (ADR 0090) |
| `animations.json` | made by `npm run rom -- export` until the port's end; by hand and in the editor since (ADR 0017); its `b_<name>` by `npm run basics` |
| `basics.json` | by hand: his basic blows, each cut from steps of one of his animations (`entity/basics.ts`) |
| `states.json` | `npm run states`, whole: the common states with his overrides and specials, no cartridge (ADR 0038) |
| `rush.json` | by hand: his rush's picks, one animation a slot, its step, and `charge`, the enders held to charge them (`combat/rushSlots.ts`, `combat/smashCharge.ts`); `npm run states` makes the states of it |
| `overrides.json` | by hand: where his common states differ, field by field (`rom/overrides.ts`, ADR 0038) |
| `specials.json` | by hand, first drafted by `npm run rom -- draft`; a fingerprint beside each state it `replaces` by `npm run states -- --accept` (ADR 0038) |
| `objects.json` | by hand; `npm run rom -- draft` and `recorded` say what the cartridge gives, beside |
| `commands.json` | by hand since the port's end; `npm run rom -- commands` writes the cartridge's beside (ADR 0050) |
| `sounds.json` | the editor's Sounds tab; `npm run rom -- export` writes a fighter's voices beside |
| `attributes.json` | by hand |
| `palettes.json` | by hand: colour sets of ours (ADR 0063) |
| `drawings.json` | by hand: drawings of ours made from his by the browser as it draws him, a recipe each, never a picture (`rom/derived.ts`, ADR 0098) |
| `look.json` | a spawn's only: made by `npm run rom -- export` (ADR 0036), beside since the port's end |

The editor saves **one section per Save**, chosen by the active tab, so a script
and a tab working on different sections never overwrite each other. The game
only reads.

Not entities, and written whole by the export: an arena's
`data/arenas/<name>/arena.json` (`src/arena/arenaFile.ts`). By hand:
`data/hud/faces.json` (where each face sits in its portrait, `src/hud/hud.ts`),
`data/fx/auras.json` (styles of the aura worked out round a drawing,
`fx/aura.ts`, set in the Aura lab; a state names one in `aura`, drawn behind
him by `fx/auraView.ts` round every drawing its animation plays, `fx/auraUnion.ts`), `data/fx/<effect>-presets.json` (looks of it to switch between in the FX lab,
the game reads none), `data/fx/<effect>.json` (an effect's look, set and saved in the FX lab:
`combo-break.json` the game reads, `fx/shock.ts`; `wave.json` and `shot.json`
only the lab, until a move draws them),
`data/hit-types.json`, `data/rules.json` (the rules of the game,
`match/rules.ts`), `data/template/states.json` (the states every fighter
shares, ADR 0038) and `groups.json` beside it (the lists an entry's `from`
names as `@ground`, `rom/specials.ts`),
`data/roster.json`, and the debug scene's scripts: the dummy's timelines,
`data/dummy-scripts.json` (`debug/dummy.ts`), and the AI's,
`data/ai-scripts.json` (`ai/script.ts`).

## What a type cannot say

- **Time is in game frames at 60 FPS**, never milliseconds.
- **Coordinates are relative to the frame's anchor, Y down**, so facing is a sign
  flip on X.
- **How long a reaction lasts is its blow's hitstun**, not its drawing: a shorter
  animation holds its last frame, a longer one is cut off.
- **`states.json` keeps a blow's short form** (`"type"`), because the editor saves
  what it loaded; everything that reads it spells the type out (`withHitTypes`,
  `src/combat/hitTypes.ts`).
- **Validation is `validateStates()`**, run by the game at load and by the
  editor; what it checks is that function.

## Sound is two files with one id space

| file | holds |
|---|---|
| `data/audio/sounds.json` | the **bank**: every effect of the original, one entry per cartridge id |
| `data/entities/<name>/sounds.json` | that fighter's **voices** and lines |

An id defined in both is an error, not an override (`soundIdCollisions()`). A
bank entry is named for what it is and its id (`hit_09`; `sfx_<id>` while nobody
knows) and plays as the driver plays its `rom` id (ADR 0092). A reaction's
`sound` resolves in the fighter's own file first, which is how he gets a voice.

## Deliberately absent

Throw boxes · per-box damage, hitstun or knockback · `onEnter` effects · a
scripting escape hatch · blockstun (`guard_hit` ends with its animation) · a
top-level `"version"`, added when the schema first breaks.
