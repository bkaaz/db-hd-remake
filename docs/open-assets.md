# Open assets

Where we look for an effect or a sound the cartridge does not have, and what a
pack has to be before anything of it is committed (ADR 0096). A reference
shelf: a pack listed here is a candidate, not something we use. What we use is
in `CREDITS.md`.

## Before a file is taken

1. **Read the licence on the pack's own page**, not a search result's summary,
   and save its text beside the files.
2. **CC0** — take it. **CC-BY** — take it, with a line in `CREDITS.md`.
   Anything else (CC-BY-SA, CC-BY-NC, a custom licence) — ask the owner first.
   "Personal use only", "no redistribution", no licence at all — never.
3. **Is it a rip?** A pack that looks like a known game is one, whatever its
   licence says. Nothing from Dragon Ball, M.U.G.E.N. or The Spriters Resource.
4. **Does it fit HD?** Our pictures are the SNES's: 15-bit colour, 16 colours to
   a palette, hard edges. A smooth, many-coloured effect is brought down to
   that by a script, never by hand.

## Listening and looking

A candidate is downloaded into **`raw/open-assets/<pack>/`** (gitignored), one
directory a pack, with a `SOURCE.txt` of `title:`, `author:`, `licence:` and
`source:` lines read off the pack's page. **http://localhost:5173/tools/open-assets/**
lists every pack's sounds and images under its licence: ↑/↓ play, S marks a
file for the shortlist. A pack without `SOURCE.txt` shows in red. The URL
says what is shown (`a` the file picked, `k` repeated narrows the list, `q`
the filter), so a file or a list is handed over as a link; the CLI prints one
under every row and one for them all.

**`npm run open-assets -- sounds`** measures every candidate sound (length,
attack, how it dies away, brightness, noise or tone, pitch and its glide) and
ranks them — by name words, by those measures, or `--like <file>` by nearness to
a reference — with `--sheet` drawing their spectrograms into `preview/`. It is
how a search is done by what a sound is like rather than what it is called;
the ear still decides. Decoding needs `ffmpeg`. A reference taken from
elsewhere is measured where it lies, outside the repo, and never kept.

## Where to look

| Where | What | How to search |
|---|---|---|
| [OpenGameArt](https://opengameart.org) | art and sound, CC0 to GPL, uneven | filter by licence; tags `effects`, `sfx`, `retro` |
| [itch.io — game assets](https://itch.io/game-assets/free) | the most VFX packs | tags `pixel-effects`, `vfx`; the licence is on each page, often only there |
| [Freesound](https://freesound.org) | recorded sound, not chiptune | licence filter CC0; good raw material for a whoosh or a crack |
| [Kenney](https://kenney.nl) | all CC0, a clean cartoon style | more for UI than for effects |
| [jsfxr](https://sfxr.me) / [ChipTone](https://sfbgames.itch.io/chiptone) | generators: what they make is ours | NES-like rather than SNES-like |

## Candidates

`?` — the licence is from a search, not yet read on the pack's page. The rest
are in `raw/open-assets/` with their `SOURCE.txt`.

### Effects

| Pack | Licence | What |
|---|---|---|
| [PVFX Foundry Thirteen](https://nerijs.itch.io/pvfx-foundry-thirteen) (nerijs) | CC0 ? | combat and elemental effects, 96×96 on a fixed grid |
| [Explosions – Pixel Art](https://aim-studios.itch.io/explosions-pixel-art) (Aim Studios) | CC0 ? | five kinds of explosion, 32×32 and 64×64 |
| [Pixel FX Pack](https://opengameart.org/content/pixel-fx-pack) (CodeManu) | CC0 | general effects |
| [Free VFX Asset Pack](https://codemanu.itch.io/vfx-free-pack) (CodeManu) | CC-BY 4.0 ? | general effects |
| [Magic sparks/attacks](https://tornadogames.itch.io/magic-sparksattacks-for-the-devs) (TornadoGames) | CC0 ? | explosions, fireballs, smoke; smooth and pixelated |
| [Hit animation](https://opengameart.org/content/hit-animation-frame-by-frame) and [2](https://opengameart.org/content/hit-animation-2-frame-by-frame) | CC0 | hit sparks |
| [Blasts, Beams, Bangs](https://sincpc.itch.io/blasts-beams-bangs) (sincpc) | ? | beams, impacts, muzzle flashes — the closest to a ki blast |
| [Retro Impact Effect Pack](https://bdragon1727.itch.io/retro-impact-effect-pack-all) (BDragon1727) | ? | retro impacts, 32×32 |
| [Pixel Explosion VFX Pack](https://rs-pixel-store.itch.io/pixel-explosion-vfx-pack) | ? | explosions, sparks, 64×64 |

### Sounds

| Pack | Licence | What |
|---|---|---|
| [Free transition sound effects](https://www.mixclap.com/en/blog/transition-sound-effects) (MixClap) | CC0 | whooshes, risers, a reversed cymbal, impacts |
| [Sci-fi Sounds](https://opengameart.org/content/sci-fi-sounds) (Kenney) | CC0 | lasers, doors, force fields, metal impacts |
| [Whoosh / Dash](https://freesound.org/people/Kastenfrosch/sounds/521999/) (Kastenfrosch, Freesound) | CC0 ? | one short dash; Freesound needs an account to download |
| [Teleport Sound](https://freesound.org/people/Breviceps/sounds/453390/), [Ethereal Teleport](https://freesound.org/people/Breviceps/sounds/466829/) (Breviceps, Freesound) | CC0 ? | sci-fi teleports; an account to download |
| [Teleport](https://opengameart.org/content/teleport) (diligentcircle) | CC0 | two teleport sounds |
| [Teleport Spell](https://opengameart.org/content/teleport-spell) (Ogrebane) | CC0 | one |
| [Weoh-Weoh-Weoh…](https://opengameart.org/content/weoh-weoh-weoh) (viwooh) | CC0 | a warble |
| [Space Laser](https://opengameart.org/content/space-laser) (bart) | CC0 | one laser |
| [50 CC0 retro / synth SFX](https://opengameart.org/content/50-cc0-retro-synth-sfx) (rubberduck) | CC0 | explosions, shots, lasers, power-ups |
| [50 CC0 Sci-Fi SFX](https://opengameart.org/content/50-cc0-sci-fi-sfx) (rubberduck) | CC0 | sci-fi |
| [Sound effects Pack 2](https://opengameart.org/content/sound-effects-pack-2) (phoenix1291) | CC0 | explosions, hits, lasers |
| [Sound effects Mini Pack 1.5](https://opengameart.org/content/sound-effects-mini-pack15) (phoenix1291) | CC0 | mixed |
| [SFX: The Ultimate 2017 16 bit Mini pack](https://opengameart.org/content/sfx-the-ultimate-2017-16-bit-mini-pack) (phoenix1291) | CC0 | 16-bit: explosions, ouches, pews |
| [SFX: The Ultimate 2017 8 bit Mini pack](https://opengameart.org/content/sfx-the-ultimate-2017-8-bit-mini-pack) (phoenix1291) | CC0 | the same in 8 bit |
| [Various Sound Effects](https://opengameart.org/content/various-sound-effects-0) (Spring Spring) | CC0 | mixed |
| [NHFEA: Sound](https://opengameart.org/content/nhfea-sound) (Roars Games) | CC0 | mixed |
