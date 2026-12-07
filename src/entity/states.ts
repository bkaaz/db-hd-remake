/**
 * State machine runner (Phase D, v0 — see docs/entity-editor.md).
 *
 * A state binds an animation + a velocity + transition rules; the entity is a
 * state machine driven by triggers. This module is pure logic: it knows nothing
 * about PixiJS, sprites or the world — the caller feeds it an input snapshot and
 * reacts to the state it returns.
 *
 * v0 vocabulary is deliberately tiny: `held:fwd`, `held:back`, `animEnd`, each
 * optionally negated with a leading `!`. `onEnter` effects, `hit` data and the
 * scripting escape hatch come in later slices.
 */

import type { SceneBar, SceneDome } from "../match/sceneLight";
import type { SceneBallDef } from "../match/ball";
import type { Aim } from "./aim";
import { borrowed, inputsOfErrors, type InputsOf } from "./inputsOf";
import type { Trail } from "./trail";
import type { ScreenCue } from "../screen";
import type { FinaleDef } from "../match/finale";
import type { Approach, Rush } from "./approach";
import type { BallDef } from "../combat/ball";
import { airProblem, type AirTimeline } from "./air";
import type { HitLightKind } from "../combat/hitLight";
import type { PaletteMarks } from "../combat/palettes";
import type { PillarDef } from "../combat/pillar";
import { hitAgainProblem, type IfHitAgain } from "./hitAgain";
import type { BoostDef } from "./boost";
import type { BandDef } from "../combat/band";
import type { ReboundDef } from "../combat/rebound";
import { WAYS, type Way } from "../arena/ways";
import { SHAKE_PATTERNS, type ShakeDef } from "../camera/shake";
import { hitTypeErrors, withHitTypes } from "../combat/hitTypes";
import { cancelWindow, type AnimSteps } from "../combat/swing";

export interface Transition {
  /**
   * Trigger expression, e.g. "held:fwd" or "!held:back" — or a **list, all of
   * which must hold**. A chain link needs two facts at once ("my attack
   * connected" and "a button was pressed"), and so will a command normal
   * (forward plus a button), so the conjunction is the general shape rather
   * than a special trigger per pair.
   */
  when: string | string[];
  /** State to enter when the trigger fires. */
  to: string;
  /**
   * Remembered, not taken: from frame `from` of the state, the first time
   * `when` holds it is kept (its press spent) and taken when the animation
   * ends, ahead of every other way out. The next part of a move typed during
   * the one before — Vegeta's `a4` → `a5` → `a6` (ADR 0013). The buffer alone
   * would forget the press long before the move is over.
   */
  queued?: { from: number };
}

/**
 * What a throw does to the one it holds, as the cartridge's handler does it
 * (`npm run rom -- port 9d`). While held he plays `m30_<thrower>_<move>`.
 */
export interface GrabDef {
  /**
   * Where he is held, by his entity's name: (dx, dy) in sprite px from the
   * thrower, dx toward the thrower's facing, one per step of the thrower's
   * animation ($0D:DE9A). A name not here is held where he stands.
   */
  at: Record<string, [number, number][]>;
  /**
   * Whoever the blow before it caught, in any state and in the air, held at
   * once with no `throwable` asked — Bukuuh Kyaku's `a9` ($20:A94C). Off the
   * floor he plays `m30_<thrower>_<move>_air`.
   */
  caught?: boolean;
  /** From frame `from` he rises a pixel a frame, `px` in all: Cell's Psychic Lift. */
  lift?: { from: number; px: number };
  /**
   * While he is held, on these frames of the state: an effect on him at `at[his name]`,
   * sprite px, x toward where he faces turned round (Psychic Lift, $10:C677; its voice is left out, `combat.md`).
   */
  strikes?: { frame: number; fx: string; at: Record<string, [number, number]> }[];
  /** On these frames of the state he cries out: Buu's throw, `$0D:D82E` on the opponent ($10:D36F). */
  cries?: number[];
  /** He flashes in his two shock palettes until let go ($20:E552). */
  shocks?: true;
  /** He stays on the step before `step` until `frame`, then hangs upside down from where he is held (field 0x14, $20:DAE1). */
  flips?: { step: number; frame: number };
  /** On this frame of the state he turns his back on the thrower, and goes on so (Gotenks's 9d at 8, `$20:BD5A`). */
  turnsAt?: number;
  /**
   * The throw ($0F:B321): on this frame of the state he is let go into
   * `reaction`, costs `damage` less his defence, and leaves at `vel` —
   * facing the thrower's way, x backwards.
   */
  launch: {
    /** The camera stays until he lands ($20:DB39). */
    stillCamera?: boolean;
    frame: number;
    damage: number;
    reaction: string;
    vel: [number, number];
    /** Without the reaction's own sound: `$0F:B321` plays none, a handler may (Bukuuh Kyaku's does not). */
    quiet?: boolean;
    /** Effects put out on the frame he is let go, from the thrower: Explosive Grab's two (`b0`s on its frame 26). */
    fx?: { name: string; at: [number, number] }[];
    /** Frames of white as he is let go: `a/18` on a body in `1b` asks for them (`$0F:E261`). */
    flash?: number;
    /**
     * Thrown the way the thrower faces, still facing him, rather than over
     * his back facing his way: `$0F:B321` given the thrower's own facing, not
     * turned (Vegeta's 9d, `$20:93FD`; Goku's `$20:826D` turns it).
     */
    ahead?: boolean;
  };
}

/** Let go, on reaching `from` he is put in `to` instead: Putty Uppercut's handler throws him again as he lands ($10:DC22). */
export interface SeizeLanding {
  from: string;
  to: string;
  vel: [number, number];
}

/**
 * A scene played on the opponent (`match/seize.ts`): taken on frame `at`,
 * set down at `place` (sprite px, dx toward the seizer's facing), playing
 * his own `anim`; thrown up and away at `launch` (vel x away from the
 * seizer), leaving the floor at each of `bounces` in turn, then lying; let
 * go into `reaction` on `release.frame`, costing `damage` less his defence,
 * at `vel` — x backwards, as a throw's.
 */
export interface SeizeDef {
  at: number;
  /** Named by a shot's `opens`, it runs by itself and leaves its seizer's move alone: Jubaku Ha's, which is the held one's own `37` (`$0F:A3D5`). */
  free?: true;
  /** Where he is set down from the seizer; none leaves him where he stands. */
  place?: [number, number];
  anim: string;
  /** He stays on `anim`'s first drawing rather than playing it (a `step`'s `toHold` plays its `anim` as far as the script's hold). */
  still?: true;
  /**
   * What happens to him on which frames of the scene: another animation, a
   * frame of his own shown, set down `at` from the seizer (x toward the
   * seizer's facing, y from the floor), drifting by `drift` px a frame until
   * the next says otherwise, hidden or shown — Oyatsu Kosen eating him; `on` keeps
   * him at that offset from the seizer, floor or not, until a step says null;
   * `lands` ends his flight where he is. With
   * `every`, again each `every` frames: an animation of his that goes round (`57`).
   * `onBy` is `on` by the held body's fighter.
   */
  steps?: { frame: number; anim?: string; show?: number; draws?: Record<string, string>; atBy?: Record<string, [number, number]>; at?: [number, number]; drift?: [number, number] | null; hide?: boolean; on?: [number, number] | null; onBy?: Record<string, [number, number]>; lands?: true; every?: number; toHold?: true; cry?: string; sound?: string }[];
  /** He flashes in his `candy` palettes until this frame: his `5f`'s first 96 ($0F:A92F), Oyatsu Kosen. */
  flashes?: number;
  /**
   * A circle of light on him: `start` px on frame `from`, 1 more a frame to `top`, then 1 less, at `at` from where
   * his feet were then (his `5f`, `$0F:A67F`); `sound` on his side as it lights (25, the charging ball's).
   */
  light?: { from: number; start: number; top: number; at: [number, number]; flickers?: true; sound?: string };
  /** A dome of light on the floor where he is, and bars of it (`match/sceneLight.ts`). */
  dome?: SceneDome;
  bars?: SceneBar[];
  /** Melee sparks left by the seizer on these frames, `at` from him: Galactic Juggle's blows. One may sound, and pause the pair (`$30B2`): the scene's frame waits with them. */
  sparks?: { frame: number; at: [number, number]; sound?: string; pause?: number }[];
  /** The screen on these frames: whitened, and back ($37 = 24, 21 and 22). */
  screens?: { frame: number; cue: ScreenCue }[];
  /** What he cries out as he is taken (Volleyball's `4d`). */
  cry?: string;
  /** From this frame he is not drawn, gone into the scene until he is let go. */
  hides?: number;
  /** Thrown up and away; none keeps him where he was set down. */
  launch?: { frame: number; vel: [number, number]; from?: [number, number]; quiet?: boolean };
  bounces?: number[];
  /** `frame`: when he is let go; with a `ball`, when it says. `whenLands` puts him in another state as he lands. */
  release: { frame?: number; damage: number; reaction: string; vel: [number, number]; whenLands?: SeizeLanding; burns?: boolean; fx?: string; fxAbove?: number; flash?: number; ahead?: boolean };
  /** What flies in his place; he comes out where it ends (`match/ball.ts`). */
  ball?: SceneBallDef;
  /** Effects put out on him every `every` frames from `from` to `to`, `at` from where he is ($20:8F8D). */
  bursts?: { fx: string; from: number; to: number; every: number; at: [number, number] };
  /** How it ends (`match/finale.ts`): with one, he is let go when it is done, not on `release.frame`. */
  finale?: FinaleDef;
}

export interface StateDef {
  /** Animation played while in this state. */
  anim: string;
  /**
   * Velocity set **on entering** the state, as an impulse: X facing-relative
   * (+ = forward), Y negative = upward. This is how a jump starts; from then on
   * physics owns the velocity.
   *
   * **`null` in a component keeps that axis** instead of setting it, which is
   * what a bounce wants: it decides how high you come back up and has no
   * business deciding how fast you were already skidding. Without it a bounce
   * has to name a horizontal speed, and any number it names is right for one
   * launcher and wrong for the next.
   */
  launch?: [number | null, number | null];
  /**
   * On an attack: the launch a reaction it sends into takes instead of its
   * own, by that reaction's name — the original picks the knockback by the
   * attacker's move for some (`$0D:D3BF`: Vegeta's knee slash lifts −6.0, not
   * the high knockdown's −7.5).
   */
  launches?: Record<string, [number | null, number | null]>;
  /**
   * Up again on entering, at a share of the speed the body last landed with
   * (`combat/rebound.ts`) — the knockdown's bounce. Horizontal speed is kept,
   * as the original keeps its push through the bounce.
   */
  rebound?: ReboundDef;
  /**
   * While true the entity is off the ground: gravity pulls on it every frame
   * and its velocity carries (momentum), instead of `vel` being re-applied.
   */
  airborne?: boolean;
  /**
   * While true the entity is low: crouching, blocking low, swinging from a
   * crouch. It changes nothing about physics — unlike `airborne` — and exists
   * only so a blow arriving can pick a reaction that stays down instead of
   * standing the defender up.
   *
   * It has to be a flag rather than a state name, because the situation
   * outlives the stance: the second blow of a string arrives while the
   * defender is already in a crouching reaction, and that reaction is low too.
   */
  crouching?: boolean;
  /**
   * Velocity in px per game frame, X measured **in the facing direction**
   * (+ = forward, − = backward), like box coordinates. Y is reserved until
   * gravity exists and is ignored for now.
   */
  vel?: [number, number];
  /**
   * Forward speed changing during the state: `[frame, px per frame]` pairs,
   * each holding from that frame of the state until the next — how the
   * original's move code walks a fighter through a move (Quadruple Kick's
   * `$20:8663`). Before the first, `vel` holds. Ground only.
   */
  velAt?: [number, number][];
  /**
   * What the move's handler does to the body in the air, by frame of the
   * state (`air.ts`): leaving the ground part-way, speeds changing in
   * flight, gravity off or only slowing the rise. Before its first `vy` the
   * state is on the ground and `vel` / `velAt` move it.
   */
  air?: AirTimeline;
  /**
   * A shove on entering, in px per frame and facing-relative like `vel` — the
   * cartridge's knockback, which loses 0.25 a frame until it stops
   * (`combat/knockback.ts`). On top of `vel`, on the ground only.
   */
  shove?: number;
  /** Frames the shove keeps its whole speed and then stops; none: it slows by friction (`combat/knockback.ts`). */
  shoveFor?: number;
  /** Finding him behind, the state it plays the turn in: idle, walking and the crouch, into `41` ($0D:C455). */
  turnsBy?: string;
  /** Whether the entity may turn to face its opponent while in this state. */
  turn?: boolean;
  /** `turn`, but only from this frame of the state: the get-up turns on its last step (`$0F:A38B`). */
  turnFrom?: number;
  /**
   * The hit type of this state's attack, which decides `onHit`, `hitstun`,
   * `hitstop` and `relaunch` — a state naming one sets none of them itself,
   * and must set `damage`. See `combat/hitTypes.ts`.
   */
  type?: string;
  /**
   * The reaction this state's attack forces on whoever it hits — the name of a
   * state **on the defender**, not here. This is how one fighter distinguishes
   * a jab from a smash: the blow decides how it is taken, not the body taking
   * it. Falls back to the defender's own `onGotHit` when a state names nothing.
   *
   * Reaction names are therefore a small shared vocabulary every fighter is
   * expected to implement (`hurt`, later `hurt_heavy`, `knockdown`).
   */
  onHit?: string;
  /**
   * The state to use instead of this one when the entity being forced into it
   * is off the ground — an air version of a reaction.
   *
   * It hangs off the *reaction* rather than off every attack on purpose: there
   * are three ways to be hit and there will be dozens of attacks, so an attack
   * names one `onHit` and gets the right air version of it for free. A blow
   * that knocks you over does so whether or not you were jumping; what changes
   * is the pose and the impulse, and both belong to the reaction.
   *
   * One hop only, and only on a forced entry — a state never redirects into a
   * transition it chose itself.
   */
  ifAirborne?: string;
  /**
   * The version of this reaction for a defender who is **crouching** — the same
   * idea as `ifAirborne`, one situation down. Without it a low fighter is stood
   * up by every blow they take, which loses the crouch they were holding.
   *
   * Airborne wins when a state somehow claims both: you cannot crouch in
   * mid-air, and a grounded reaction on a body in the air erases the jump.
   */
  ifCrouching?: string;
  /** Where a blow sends a body already in this reaction, whatever the blow — see ./hitAgain.ts. */
  ifHitAgain?: IfHitAgain;
  /**
   * The block reaction to use while in this state, instead of the file's
   * `onGuard`. What it exists for is the crouching guard: the stance is the
   * only thing that still knows whether the defender was low when the blow
   * arrived.
   *
   * It hangs off the *stance* rather than off the attack, because how you
   * cover is a fact about you: the same jab is blocked standing or crouching
   * depending on what the defender was doing. An attack that must not be
   * blocked low is a different question and belongs to the attack.
   */
  guard?: string;
  /**
   * A blow arriving in this state is blocked. The guard is a stance the button
   * holds you in, and blockstun keeps it — a blocked string stays blocked — so
   * it is marked on the states rather than read off the button: a fighter who
   * holds guard through their own attack must not be blocking with it.
   */
  guarding?: boolean;
  /**
   * Every blow arriving in this state is blocked in place, at this much ki a
   * blow, the state going on with its clock — pushed back as a block is — and
   * lands once he has less: a charged S3 holding (owner, 2026-11-26).
   */
  braces?: number;
  /**
   * The move meets shots: each grinds on him for ki, as on a brace, his
   * move slowed meanwhile, and none stops him — the ultimates of Freeza,
   * Cell and Gohan (owner, 2026-12-06; rejected: a shot as strong as the
   * move gone at once and him stopped). Melee blows land as ever.
   */
  meetsShots?: true;
  /**
   * How severe a reaction this is: flinch below stagger below knockdown below
   * lying on the floor. Absent means 0, which is every state that is not a
   * reaction — so any reaction outranks standing there.
   *
   * The rule it exists for: **a blow never lowers the rank the defender is
   * already in.** A jab does not rescue someone in the middle of being knocked
   * down, and does not stand a floored fighter back up. Being helpless is a
   * stronger fact than being hit lightly, and severity is one number rather
   * than a table of which reaction may replace which — which would grow with
   * every fighter and every reaction.
   */
  rank?: number;
  /**
   * Game frames both fighters freeze for when this state's attack connects,
   * overriding the entity's `hitstop` attribute. A heavier blow wants a longer
   * pause, and that belongs to the blow rather than to either body.
   */
  hitstop?: number;
  /**
   * Game frames this state's attack holds its victim helpless, overriding the
   * entity's `hitstun` attribute. **The blow decides, not the pose**: a reaction
   * used to last exactly as long as its animation, which meant a drawing was
   * quietly setting frame data, and combos are nothing but
   * `defender's hitstun − attacker's recovery`.
   *
   * It owns the reaction's length in both directions — a shorter animation
   * holds its last frame, a longer one is cut off — because the alternative is
   * the two disagreeing and nobody knowing which won.
   *
   * Airborne reactions ignore it: they end when the ground arrives, and being
   * helpless in the air lasts as long as the fall.
   */
  hitstun?: number;

  /**
   * The last frame of this attack at which it may be **cancelled** into the
   * next link of a chain, counted from entering the state and not counting the
   * frames a hit pause froze — the same clock the defender's hitstun runs on.
   *
   * Without it the cancel window is the whole animation, which ties two things
   * that want opposite lengths: recovery should be long enough to read and to
   * punish, while the window should be short enough that the *latest* possible
   * cancel still lands inside the hitstun the blow gave (`combat.md`). One
   * number cannot be both, and the string quietly stops being a combo.
   *
   * Absent means "until the animation ends", which is what every attack did
   * before this existed.
   */
  cancelBy?: number;

  /**
   * Frames before this attack may connect **again**, while its hit box is still
   * out. Absent means one swing lands once, which is every attack that does not
   * set it.
   *
   * It is on the blow rather than in the animation because how often a move hits
   * and how it is drawn are different questions: a beam is one sprite held for
   * half a second, and ten hits should not mean ten authored steps. Two things
   * come with it and are the caller's problem, not this field's — every hit
   * scales the next (`combat/scaling.ts`) and every hit freezes for `hitstop`.
   */
  rehit?: number;

  /**
   * Ki gained per frame while in this state, and spent when negative.
   *
   * On the state rather than in the engine because a `charge` state the engine
   * knew by name would be a rule the data cannot see. Absent means the state
   * leaves the meter alone, which is all of them but one. What a special pays
   * is `cost` below, not a negative rate: the price of a move is not a function
   * of how long its animation is.
   */
  ki?: number;

  /**
   * Ki spent **on entering** this state, and the price of admission: a
   * transition into it does not fire at all when the meter is short.
   *
   * One number rather than a cost plus a separate "can afford" trigger, which
   * are two ways to say one thing and can disagree. A special you cannot pay
   * for should not come out — not come out and do nothing.
   *
   * Distinct from `ki`, which is a rate: charging gains per frame, a special
   * pays once however long its animation runs.
   */
  cost?: number;

  /**
   * A spawn entity thrown into the world on entering this state — a projectile,
   * which unlike an effect goes on to hit somebody.
   *
   * `at` is where it appears, in sprite px from this entity's anchor and
   * facing-relative (+x = forward, −y = up), like a box. The moment is the
   * *entry*, so a move that charges before it fires is two states, which is how
   * this project already splits every move whose timing is drawn (the knee, the
   * hop). Nothing here says what the bolt does: it is an entity, and its own
   * states own its damage, its reaction and its speed.
   */
  /**
   * The ball this state holds in the hands while it charges — added light, not
   * a sprite (`combat/ball.ts`). A state without one lets it shrink away; a
   * state that `fires` takes it at once.
   */
  ball?: BallDef | BallDef[];
  /**
   * Whether this state's blow sets whoever it hits burning, until they land —
   * the Kamehameha's ($2A:99CC, `combat/palettes.ts`); shown on a defender with
   * `burn` sheets.
   */
  burns?: boolean;
  /** Frames the whole screen goes white when this state's blow lands — the Kamehameha's 16. */
  hitFlash?: number;
  /** The backdrop's shake as this state's blow lands, a hit and not a block (`camera/shake.ts`). */
  hitShake?: ShakeDef;
  /**
   * This state's blow sends the opponent to another arena that way, where one
   * lies (`arena/ways.ts`); where none does, he only takes its reaction.
   */
  sends?: Way;
  /**
   * What this state's blow turns into where it lands — an effect put at the
   * middle of the boxes' overlap in place of its `hitFx` (`combat.md`): the
   * original's projectiles, each rewritten into its explosion ($2A:8E31).
   */
  burstsInto?: string;
  /**
   * For a falling bolt: its ground is this many game px above its thrower's
   * floor, and reaching it puts out its `burstsInto` there and ends it —
   * Vertical Ki's shot, rewritten as a/02 at y B8 ($0F:BB05; ADR 0014). Negative
   * for one that flies on through the floor: Kakusan's low ball, whose code has no floor.
   */
  burstsAbove?: number;
  /** For a bolt that reaches its `burstsAbove`: its burst this far under it, with its hit sound (Negative Arrow's, `$0F:C7F6`). */
  burstsBelow?: number;
  /** Drawn a pixel back every other frame until this frame of the state (Cell's intro, $10:C26B). */
  quivers?: number;
  /** For a bolt: its blow is its set's, spent by whichever of them lands first: Bakuretsu Rush's and Tri Eruption's four. */
  sharesBlow?: boolean;
  /** For a bolt: held inside the screen's sides, 16 px in, as Cell Junior falls (`$0F:C6C7`). */
  keptOnScreen?: boolean;
  /** For a bolt that reaches its `burstsAbove`: the bolts it is rewritten as, on the floor, in its place: Evil Energy's two (`$0F:D416`). */
  landsAs?: string[];
  /**
   * An effect put on the floor under the entity as this state begins — the
   * dust a body raises hitting the ground, which the original puts at the
   * body's x on the floor line ($0D:DE6C), whatever the drawing shows.
   */
  groundFx?: string;
  /** Health he loses entering this state, as a blow worth it would cost him: the wall's (owner, 2026-11-26). */
  hurts?: number;
  /** A charge begins here: what boosting it asks (`entity/boost.ts`). */
  boosts?: BoostDef;
  /** Part of a charge a boost plays fast: it goes on through these, and ends on leaving them. */
  charging?: boolean;
  /** A reaction sending him flying away that a vanish may chase (`chase`): the sendoff (owner, 2026-11-26). */
  chaseable?: boolean;
  /**
   * The animation whose first step's body — hurt and push boxes — this state
   * stands in, its own drawing having none: the sendoff's flight, drawn as a
   * body sent to another arena, the cartridge's, which nothing may hit
   * (owner, 2026-11-26).
   */
  boxesOf?: string;
  /** In the air, the animation he plays the last few px before the ground, `anim` being the flight's (`entity/landingPose.ts`): thrown upright, landing flat. */
  fallAnim?: string;
  /** Not drawn while in this state: a vanish, with no picture of its own yet. */
  hidden?: boolean;
  /** Entering it, he stands this many sprite px past the opponent, on his far side, at his height, facing him: a vanish's coming out. */
  appears?: number;
  /** With `appears`: how far from him on his near side, where the edge leaves no room past him — the blow's middle on him, as he is pinned and drifts into nothing (owner, 2026-11-27). */
  appearsNear?: number;
  /** With `appears`: behind the attacker, whichever way he goes — a counter's coming out (`combat/counter.ts`). */
  appearsBehind?: boolean;
  /** With `appears`: this many sprite px above the opponent's feet, to strike down at him (owner, 2026-11-26). */
  rises?: number;
  /** The opponent stands still while he is in this state, until its blow has landed: a vanish's chase. */
  stillsFoe?: boolean;
  /** A dash's flight: two that meet are both thrown back, nobody hit (`combat/dashClash.ts`). */
  clashes?: boolean;
  /** Arriving here holds the opponent still this many frames, whatever this one does meanwhile: the dash after him, arrived (owner, 2026-11-30). */
  freezesFoe?: number;
  /** A stunned opponent's stun stands still while he is in this state: a charge begun in a combo (`combat/stunHold.ts`). */
  holdsStun?: boolean;
  /** Arriving here goes on with the stun he came in with, where any other state starts free: a reaction's second pose (the crumple's panting). */
  keepsStun?: boolean;
  /** Leaving it, not this attack again (`restsAs`) for this many frames: a blow of the rush, a Smash (`combat/attackRest.ts`). */
  rests?: number;
  /** The attack its rest keeps from being thrown again at once, asked by `resting:<name>`: `rush`, or a Smash's name, its levels and parts alike. */
  restsAs?: string;
  /** A blow paid for in ki: the combo's scaling never takes it below its own floor (`combat/scaling.ts`). */
  paid?: boolean;
  /** A reaction a blow that puts him in takes no step of the combo's scaling: the stun (`Combo.hit`). */
  keepsScaling?: boolean;
  /** Entering it, a stunned opponent is left at least this much stun: the charge's second level, let go at once, still lands. */
  stunsAtLeast?: number;
  /** Its blow's reaction is taken whatever he is in, no `ifHitAgain` of his turning it: a chase's, off S3's high reel too. */
  forces?: boolean;
  /** Where its blow lands it opens a vanish's chase (`chase`), whatever it sends him into: S3's and Smash's. */
  opensChase?: boolean;
  /** Its `launches` send him down, not up, while he flies above the attacker's own jump (`combat/chaseLaunch.ts`). */
  sinksAbove?: boolean;
  /** Each chase after the first sends him this much faster again along, a fraction of its `launches` (owner, 2026-11-26). */
  quickens?: number;
  /** Entering it counts a vanish of this combo (`chased:N`). */
  vanishes?: boolean;
  /**
   * A reaction he is given once a combo: a blow that would send him here again
   * before he is free sends him to this one instead — the crumple, so it opens
   * a combo once and is not a loop (owner, 2026-11-26).
   */
  oncePerCombo?: string;
  /**
   * On an attack: the shove, px a frame, the reaction it sends him into takes
   * in place of its own — a charged S2's, less the harder it is (owner,
   * 2026-11-26).
   */
  pushes?: number;
  /**
   * On an attack: its blow takes him along — he flies as the attacker does,
   * the same speed and gravity, so the two stay level: Smash alone, charged
   * higher each level (owner, 2026-11-26).
   */
  carries?: boolean;
  /** On an attack: a guard it meets does not hold, the blow lands as on an open body (a charged S2's top). */
  breaksGuard?: boolean;
  /**
   * A blow all round him, from no drawing's box: the combo break's blast, on
   * the state's frames `from` to `to` (`combat/burst.ts`): a circle fitted
   * round the drawing he bursts in, grown by its look's `ball.grow`
   * (`data/fx/combo-break.json`) — the ball drawn is what hits. A guard that
   * holds it slides out past it.
   */
  blast?: { from: number; to: number };
  /** His aura in this state: a style of `data/fx/auras.json`, worked out round the drawing he shows (`fx/auraView.ts`). */
  aura?: string;
  /** Px added to that aura's size here, less than 0 closer to him (`fx/aura.ts` resized): the combo break's, 1 closer than his charge's. */
  auraSize?: number;
  /** That aura grown over its first `frames` frames from `from` px off him to as far as it goes (`fx/aura.ts` grownStyle): the combo break's to a ball. */
  auraGrow?: { from: number; frames: number };
  /** That aura as far as it goes from the start — its ball whole, a number how much of the way to his farthest px it reaches (`fx/aura.ts` wholeStyle) — shown from `auraAfter` frames into it: the combo break's, a white flash of him and then the ball (owner, 2026-12-07). */
  auraWhole?: boolean | number;
  auraAfter?: number;
  /** Another aura style drawn too, as it is, between that one and him: the combo break's border in its ball's colour. */
  auraAlso?: string;
  /** That aura spreading out round its middle and fading at its end (`fx/auraBall.ts` spreadOut): the combo break's ball. */
  auraOut?: { at: number; frames: number; spread: number };
  /** The combo break's ball stays up while he is in this state, as Cell's Energy Field's does (`fx/shock.ts`); it shrinks once he leaves. */
  burstBall?: true;
  /** A state of the combo break: no counter meets its blast, and a spent gauge pants once it is over, not in it. */
  comboBreak?: true;
  /** An effect put on the floor at a beat while the state plays (`entity/trail.ts`). */
  trail?: Trail;
  /** Closing on the opponent by a share of the distance (`entity/approach.ts`). */
  approach?: Approach;
  /** The speed an `approach` of the state before set goes on here. */
  keepsApproach?: boolean;
  /** He runs to the middle of the screen at `speed`, `arrived` within `within` px, whatever he was facing ($20:B85C). */
  toCentre?: { speed: number; within: number };
  /** The state whose `seize` this one goes on playing: a scene over several states. */
  sceneOf?: string;
  /** Its animation goes round, whatever the file says: a run that lasts as long as it must. */
  animLoops?: boolean;
  /** A shot that lands puts its thrower in this state instead of striking: the scene it opens (Volleyball's ring). */
  opens?: string;
  /** A shot's vy closing on the opponent's height (`entity/aim.ts`). */
  aim?: Aim;
  /** Rushing at the opponent until a set distance, then `arrived` (`entity/approach.ts`). */
  rush?: Rush;
  /** A scene played on the opponent — Saiyan Meteor's (`match/seize.ts`). */
  seize?: SeizeDef;
  /** What it does to the arena's art, on which of its frames (`src/screen.ts`) — Saiyan Meteor's `$37`. */
  screen?: [number, ScreenCue][];
  /**
   * For a bolt: the frames it lives before it is simply gone, as an object's
   * own code ends it — Large Ki Blast's 80 ($0F:B80F). Absent: until it hits
   * or leaves the stage.
   */
  lasts?: number;
  /**
   * For a bolt: it plays on where it hits rather than being gone — the
   * blow still lands once. Vegeta's Ground Flare and Energy Field (owner,
   * from the original, 2026-11-02).
   */
  outlivesHit?: boolean;
  /**
   * For a bolt: it stays on whoever put it out, where it was put, every
   * frame — Vegeta's Energy Field ($0F:BBB3). The bolt still cannot reach
   * him (ADR 0014); `Projectiles` moves it.
   */
  rides?: boolean;
  /**
   * For a bolt: gone when whoever put it out leaves its move ($0F:BB51,
   * $0F:B9C0) — `true`, the move he was playing (every part of it); a list,
   * those moves by id, Final Flash's head `["ac", "b5"]` ($0F:BE66).
   */
  endsWithMove?: true | string[];
  /**
   * Entering it puts the entity behind the opponent, where a blow armed puts
   * it in front — Side Slash, the 3D move ($0D:D8D5). It lasts until either
   * arms another.
   */
  behind?: boolean;
  /**
   * The camera does not follow vertically while he is in this state, nor a body
   * thrown from it (`grab.launch.stillCamera`) until it lands (field 0x27 bit 0).
   */
  stillCamera?: boolean;
  /** Leaving it he flips, whatever else is so (field 0x27 bit 1, $20:DB5C, $01:85BF): a thrower with the body behind him. */
  flipsOnLeaving?: boolean;
  /** The same from this frame of the state: a throw's handler that goes behind part-way ($20:DA73, frame 30). */
  behindAt?: number;
  /**
   * A blow that touches its hit box is turned on the striker: he is held and
   * this state goes to `to` (`match/parry.ts`). `except` names, by his fighter,
   * the moves that get through ($2A:86D1).
   */
  parry?: { to: string; except: Record<string, string[]> };
  /** For a bolt: its ground is its thrower's floor, not the height it left from, and nothing bursts there: Regeneration's arm, a shot that comes down to the opponent's height (Yuudoh). */
  fallsToFloor?: boolean;
  /** For a bolt: it bursts where its `lasts` runs out, as it arrives (Aerial Assault's five, $0F:CDFE). */
  burstsAtEnd?: boolean;
  /** For a bolt: a hit pause does not hold it, as its code never asks (`$30B2`; $0F:CACA). */
  throughPause?: boolean;
  /**
   * Shake the backdrop as this state begins, as the original's `$E3` does
   * (`camera/shake.ts`) — the knockdown's bounce sets `{ "pattern": 1,
   * "frames": 8 }`.
   */
  shake?: ShakeDef;
  /** His palettes by the state's frame: Gohan's intro glows, then shows `0x117` ($20:A478). */
  paletteAt?: PaletteMarks;
  /** The blow of the state before goes on here: a part cut for something else, nothing re-armed (Suki Combo at 118). */
  sameSwing?: boolean;
  /** What this state's blow lights where it lands, a hit and not a block (`combat/hitLight.ts`). */
  hitLight?: HitLightKind;
  /** Its ball's share of the whole: a lower charge level's smaller one. */
  hitLightSize?: number;
  /**
   * Palettes run through from frame 1, `alt` on the alternate colours: the
   * original picks by player, whose colours they are (Gohan's `ae`, `$20:B3DE`).
   */
  paletteRun?: { plain: string[]; alt: string[] };
  /**
   * Its ground speed ends with its blow's contact: a run that stops where it lands (Flaming Headbutt, `$10:BC30`).
   * A number is the first frame it may: a blow's box is out a frame early in ours (kept so, owner 2026-11-07), before the steps the original takes first.
   */
  stopsOnContact?: boolean | number;
  /** `[frame, px]`: his drawing is that far down from that frame on, what a handler adds to field `0x10` (Flaming Headbutt, `$10:BBCB`). */
  dips?: [number, number][];
  /** The speeds he comes in with are kept, for a `resumesFlight` later in the move (fields `0x80`, `0x82`). */
  savesFlight?: boolean;
  /** He goes on at the speeds a `savesFlight` kept: Evil Energy, when it lets him fall (`$10:B73F`). */
  resumesFlight?: boolean;
  /** Connecting leaves this state at once: the attacker's hitstop begins a frame into the next one, not here. */
  catches?: boolean;
  /**
   * The state's frame on entry, its animation shown from there — a handler
   * starting another move part-way (Bukuuh Kyaku's `1a` at 21, `$20:A994`),
   * where a part cut for it would cut every state playing the animation whole.
   */
  startsAt?: number;
  /** Plays its animation from the start though the last state played it too: a handler sending a move back round (Planet Attack, `$0F:F3BC`). */
  replays?: boolean;
  /** A throw: the opponent held from this state's start and let go with a launch (`match/throw.ts`, ADR 0035). */
  grab?: GrabDef;

  /**
   * The band of light from the hands to the head of the beam this state threw
   * (`combat/band.ts`) — drawn while the head is in the world.
   */
  band?: BandDef;
  /** A light on the floor, started by this state and running on its own clock through the next ones. */
  pillar?: PillarDef;
  fires?: {
    spawn: string;
    at: [number, number];
    /** In place of `at`, by the button of the command that began the move: Earth Stab's distance ($10:D5F6, field `0x30`). */
    atBy?: Record<string, [number, number]>;
    /**
     * How big the thing comes out at no charge and at full charge. It multiplies
     * the drawing and the boxes placed through it — a bigger bolt reaches
     * further — and **not** its speed: velocity is in sprite px per frame
     * against the world's scale, so folding size into that scale made a fully
     * charged bolt cross the stage in half the time (found in a recording,
     * 2026-08-25). Absent means one size.
     */
    size?: [number, number];
    /**
     * Which of the spawn's own states it starts in, when it has more than one
     * way to travel. The kamehameha's head is one entity with one drawing and
     * two flights — level and climbing — so the shape stays in the spawn's
     * `states.json`, where every other fact about how a bolt moves lives, and
     * the move only says which of them it wants. Absent means the spawn's own
     * `initial`.
     */
    state?: string;
    /**
     * Spawns put out beside it that never hit and are gone when it is. One
     * without `around` is on the thrower's hands — the Kamehameha's base —
     * moved with him and gone as he leaves the move that fired it, a blow
     * taken or the move over (`Projectiles`).
     */
    with?: {
      spawn: string;
      /** Where it comes out, as `at`; absent, where the bolt does. */
      at?: [number, number];
      /** Kept this far from the bolt every frame, in px not mirrored by facing and never flipped (Energy Sphere's sparks, $0F:DF1D). */
      around?: [number, number];
    }[];
    /** More bolts on the same frame, each hitting on its own, its own spawn or this one's: Kakusan's three. */
    also?: { at: [number, number]; spawn?: string; state?: string }[];
  };
  /**
   * The step of the animation this state stops on and holds for as long as it
   * lasts — the Kamehameha's firing pose, held while the beam is in the air
   * rather than played out into the recovery behind it.
   */
  holdStep?: number;
  /** Let go of that step on this frame of the state, for a hold that ends: Psychic Lift's rise. */
  holdFrames?: number;
  /** While it holds, the steps from this one to `holdStep` play over in turn: Mr. Buu's Planet Attack, 140 and 141 through its flight. */
  holdFrom?: number;
  /** Its animation from the top though the state before played the same one: a script that goes round ($10:D155). */
  fromTop?: boolean;
  /** The script's sounds stay silent here: Buu's charge says its line once, though its script goes round (recorded). */
  muted?: boolean;
  /**
   * The script's sounds of `step` play on frame `at` of this state, not as the
   * step begins; none, never. A charged blow's wind-up stops on that step, so
   * its swing is heard when the blow goes, not when the charge starts (owner, 2026-11-27).
   */
  delaysStep?: { step: number; at?: number };
  /** Drawn bobbing where he stands, as the pose above the arena is (`entity/hover.ts`). */
  hover?: boolean;
  /** Sounds on these frames of the state: what a handler plays by the frame, in no script ($10:D9DE). */
  soundsAt?: [number, string][];
  /** On reaching its floor, in place of its blow's burst and sound: `a/20`'s `a/02` and `08` (`$0F:E2B0`). */
  floorBurst?: string;
  floorSound?: string;
  /** Arriving here, a KO's half speed is over before he lies done — Goku's last landing ($10:B022), not Vegeta's. */
  fullSpeed?: boolean;
  /**
   * From this frame of the state, drawn in his glow — the palette 8 records
   * past his own, loaded while he charges ($0F:A072) — if he has one.
   */
  glow?: number;
  /** Frames of his own colours, then of his `charge` ones, by turns after a flash on entering (`blinkOn`): a charged S3 holding (`combat/smashCharge.ts`). */
  blinks?: number;
  /**
   * From this frame of the state, drawn in his winning colours — the palette
   * 0x98 records past his own, Vegeta's in his pose ($20:9257) — if he has them.
   */
  win?: number;
  /** From a frame, the input transitions of another state too, ahead of its own (ADR 0013). */
  inputsOf?: InputsOf;

  /**
   * Frames of holding this state for its charge to reach full. The level is a
   * fraction the *next* thing carries — what a charged move grows is whatever
   * it throws, not this state.
   *
   * A number rather than a rung per level: the owner's kamehameha charges
   * continuously and its bolt is scaled by how long you held it, so "small" and
   * "large" are two readings of one value and would be two states pretending to
   * be a dial. Reaching the top is the `charged` trigger, which is how a move
   * lets go of itself rather than waiting for a button that can add nothing.
   */
  charge?: number;

  /**
   * A sound **retriggered** for as long as this state lasts, rather than played
   * once on entering it.
   *
   * Not a seamless loop, which repeats at exactly the clip's own length and can
   * never overlap itself. The original's charge is one short clip fired again
   * before the last copy has finished, and the copies stacking is what turns a
   * repeat into a sustain. `loopEvery` is how often.
   *
   * Two states naming the same one hand it over rather than restarting the
   * clock, which is what keeps a hitch out of the seam between a drop-in pose
   * and its loop.
   */
  loopSound?: string;

  /** Frames between copies of `loopSound`. Shorter than the clip is the point. */
  loopEvery?: number;
  /** The state's frame `loopSound` stops being fired on — Saiyan Meteor's charge, 36 ($20:89C7). */
  loopUntil?: number;
  /** The state's frame `loopSound` starts being fired on — Goku's intro, 65 ($20:805E). */
  loopFrom?: number;
  /**
   * Effect entity spawned where this state's attack connects. Same idea as
   * `onHit` and `hitstop`: the blow decides how it is taken, how long the game
   * stops, and what the impact looks like. Defaults to the cartridge's `hit_spark`.
   */
  hitFx?: string;
  /**
   * Health this state's attack takes off — the blow's own, never its hit
   * type's or the entity's (ADR 0019). Required on every state whose
   * animation has a hit box.
   */
  damage?: number;
  /**
   * Whether blows pass straight through this entity while it is here. Not "a
   * hit for no damage": nothing connects at all, so there is no spark, no
   * noise, the combo does not grow and the attacker's swing is not spent — the
   * same active frames may still land once the state is over.
   *
   * It is what a fighter on the floor needs and rank cannot give. Rank already
   * stops anything *interrupting* a knockdown, but a refused reaction still
   * costs health, so a body that can neither block nor move takes free damage
   * for as long as the attacker keeps swinging.
   */
  invulnerable?: boolean;
  /**
   * Bodies are not pushed apart while either is in a state with this — the
   * original's field 0x96 bit 7, which its bodies routine skips on
   * ($2A:80F5): pinned lying under Galactic Gunfire, the thrower above him.
   */
  pushless?: boolean;
  /**
   * On this frame of the state, the opponent's held script goes on — his
   * `freed` trigger. Pinned does it 8 frames into lying, and only then does
   * Galactic Gunfire fire, aiming until he is down ($0F:A545 sets the
   * other's field 0x4b past his `f0` hold, $01:86F0; ADR 0035).
   */
  frees?: number;
  /**
   * A finale of the state's own, the opponent left where he is (`finales.ts`,
   * ADR 0035): thrown on its `frame`, it plays on through the states after,
   * telling the thrower `ballLanded` and `finaleDone` — Galactic Gunfire's
   * ball. Saiyan Meteor's is its seize's (`seize.finale`).
   */
  finale?: FinaleDef;
  /**
   * The throw's own blow on the opponent wherever he is, held or not — on
   * this frame of the state (0 the frame it is entered on), into `reaction`,
   * costing `damage` less defence, leaving at `vel` facing the thrower's way
   * ($0F:B321): Galactic Gunfire's on the body it pinned.
   */
  throwsFoe?: {
    frame: number;
    damage: number;
    reaction: string;
    vel: [number, number];
    /** He keeps facing the thrower, x still away from him: as a grab's `launch.ahead`. */
    ahead?: boolean;
    /** Left on him as he goes, `at` px from him toward the thrower's facing: Vegetto's shot ($20:CF89). */
    fx?: { name: string; at: [number, number] };
  };
  /**
   * Whether this state's attack may lift or floor a body that is already
   * helpless — a **relaunch**. Only `RELAUNCH_LIMIT` of them land in one combo; past
   * that the blow still connects and still hurts, but the victim keeps falling
   * on the arc they were already on.
   *
   * It is authored on the blow rather than derived from whether its reaction
   * launches, because the two questions differ: every knockdown launches, and
   * only some of them are meant to be able to do it twice.
   */
  relaunch?: boolean;
  /**
   * Sound played on entering this state — the swing, not the impact. A list
   * when the moment is more than one noise: a ki blast is the shot *and* the
   * shout, and those are two clips that have to be able to vary apart.
   */
  sound?: string | string[];
  /** Sound this state's attack makes when it lands. */
  hitSound?: string;
  /** Sound this state's attack makes when it is blocked. */
  blockSound?: string;
  /** Evaluated in order; the first firing transition wins. */
  transitions?: Transition[];
}

export interface StatesFile {
  initial: string;
  /**
   * State forced on the entity when an attack connects, whatever it was doing.
   * MUGEN does the same with its GetHit state; keeping it a single field means
   * no state has to remember to handle being hit.
   */
  onGotHit?: string;
  /**
   * For a spawn put out beside a bolt (`fires.with`): the state it is forced
   * into when the bolt is gone, played out before it goes too — the
   * Kamehameha's base on its way out ($0F:E70F). Absent: gone with the bolt.
   */
  onRelease?: string;
  /**
   * State forced on this entity when it blocks a blow: the same idea as
   * `onGotHit`, for the case where the defender was holding back at the moment
   * of contact. Absent means this fighter cannot block at all.
   */
  onGuard?: string;
  /** A shot's strength where its damage in points of 16 is the wrong one: a field's, which meets bigger shots than it hurts (`match/shotsMeet.ts`; owner, 2026-12-05). */
  strength?: number;
  /** A shot that eats every shot it meets, whole, and flies on untouched, though it hurts for nothing: Freeza's Jubaku Ha (owner, 2026-12-05). */
  eatsShots?: true;
  /** State forced on him once on his feet after fatigue is spent (`combat/fatigue.ts`): the original's tired `40`. Absent: he never tires. */
  onTired?: string;
  /**
   * The spark this entity's blows leave when their state names none — the
   * cartridge's fighters all leave the original's. Absent:
   * `DEFAULT_HIT_FX`.
   */
  hitFx?: string;
  /**
   * The spark any of its blows leaves when blocked — the original has one of
   * each. Absent: a blocked blow leaves the spark it would have landed with.
   */
  guardFx?: string;
  /** The states the end of a round forces on him (`match/round.ts`). Absent: he cannot be knocked out. */
  round?: RoundStates;
  states: Record<string, StateDef>;
}

/** docs/rom.md, A KO and the round's end — each is entered from outside, never transitioned into. */
export interface RoundStates {
  /** His intro, played on the arena before the fight (`3c`, `match/opening.ts`). */
  intro?: string;
  /** Forced on him when his health runs out: the KO's `1c`. */
  ko: string;
  /** Lying here, he is done: the round may end, and a KO's half speed is over ($0D:EBB8). */
  down: string;
  /**
   * The winner's poses, one at random (owner): `3e`, and `82`, which the
   * original gives only above the arena — a fight this game will not have.
   */
  win: string[];
}

/** Whether a body in `def` may turn to face its opponent on the state's frame `elapsed`. */
export function mayTurn(def: StateDef, elapsed: number): boolean {
  return !!def.turn || (def.turnFrom !== undefined && elapsed >= def.turnFrom);
}

/** Which buttons are still down — the controller's `holding`. */
export type Held = { attack: boolean; guard: boolean; smash: boolean; blast: boolean; strike: boolean; dash: boolean; charge: boolean; boost: boolean };

/** What the entity's controller is asking for this frame, facing-relative. */
export interface InputSnapshot {
  fwd: boolean;
  back: boolean;
  /** Up is a world direction, not facing-relative — it starts a jump. */
  up: boolean;
  /** Down is a world direction too — it starts a crouch. */
  down: boolean;
  /**
   * The buttons — Burst Limit's attack, guard, smash and ki blast, then the
   * original's two that ours lacked (`strike`, its X; `dash`, its L/R). Each
   * went down **this frame** (edge, not held).
   */
  attack: boolean;
  guard: boolean;
  smash: boolean;
  blast: boolean;
  strike: boolean;
  dash: boolean;
  /** RB pressed, buffered as the other buttons are: a vanish (`pressed:boost`); held, the boost reads `held:boost`. */
  boost?: boolean;
  /**
   * The cartridge's commands met this frame (`input/command.ts`): the move
   * each starts, to the button it was pressed with — `command:<move>`.
   */
  commands?: ReadonlyMap<string, string>;
  /**
   * Buttons still down. Separate from the four edges above: a press is a
   * moment and this is a state, and only the second can express a stance you
   * hold.
   */
  holding: Held;
}

/** Things that happened to the entity this frame, rather than being asked for. */
export interface Signals {
  /** A non-looping animation reached its end (latched until it changes). */
  animEnded: boolean;
  /**
   * The hitstun this entity was put in has run out — the defender's own clock,
   * counted down by the engine and untouched by how long the pose takes. True
   * whenever there is none left, so a state nobody stunned reads it as true and
   * a reaction reads it exactly once its blow has finished holding it.
   */
  stunEnded: boolean;
  /** Moving downward — true from the apex of a jump onward. */
  falling: boolean;
  /**
   * Falling and within `landCue` of the ground — the cue to start a landing
   * pose *before* touching down, so it is visible rather than a flicker.
   */
  nearGround: boolean;
  /** The entity touched the ground (latched until the state changes). */
  landed: boolean;
  /** Stopped by the screen's edge or the world's (latched until the state changes): the `wall` trigger. */
  walled?: boolean;
  /**
   * Per button: the opponent is nearer than the entity's `closeRange` for it —
   * how the original picks a close normal over a far one with the same button.
   * A button with no range is never close.
   */
  close: Readonly<Partial<Record<CloseButton, boolean>>>;
  /** The opponent can be thrown and is within `grabRange` — the original's grab condition ($0D:F650). */
  grab: boolean;
  /** Filled in by the state machine: frames this state has run (`frames:N`). */
  framesIn?: number;
  /** Filled in by the state machine: buttons let go since this state began (`released:`). */
  released?: ReadonlySet<string>;
  /**
   * The attack this entity is in has **connected** — landed or been blocked,
   * but never merely swung. A swing that has not may still be cancelled once
   * it has missed; the state machine works that out from its animation.
   */
  hitConfirmed: boolean;
  /**
   * Filled in by the state machine: `hitConfirmed` before `cancelable` narrows
   * it to a window — the `connected` trigger, for a move that changes course
   * the moment its blow is spent (Slash Down Kick, $20:87AA).
   */
  connected?: boolean;
  /** The attack this entity is in was blocked, this state: `connected` and not a hit. */
  blocked?: boolean;
  /** A `rush` has set the entity down by the opponent this state. */
  arrived?: boolean;
  /** The opponent's state `frees` this one, since it entered its state. */
  freed?: boolean;
  /** The attack it is resting after (`restsAs`), what `resting:<name>` asks. */
  restingFrom?: string;
  /** The ball of this entity's `finale` has reached the floor, this state. */
  ballLanded?: boolean;
  /** A bolt of his that lives through his move alone has landed, this state: Mr. Buu's ball forming at his hands (`shotLanded`). */
  shotLanded?: boolean;
  /** This entity's `finale` is over — the white gone — this state. */
  finaleDone?: boolean;
  /** Health left — what `health:N` (N or less) asks: an ultimate opens below a red bar. */
  health?: number;
  /**
   * The opponent's distance in sprite px, while he could be taken hold of
   * (`throwable`) — what `grab:N` asks; undefined while he could not.
   */
  grabbable?: number;
  /** The opponent's distance in sprite px, whatever he is doing — what `within:N` asks. */
  distance?: number;
  /** Ki in the meter right now — what a state's `cost` is measured against, and `ki:N` asks. */
  ki: number;
  /**
   * Nothing this entity fired is still in the world. True for anyone who has
   * thrown nothing, so a state that never fires reads it as "over" — the only
   * useful reading for a fighter holding a pose until his beam is gone.
   */
  spawnEnded: boolean;
  /**
   * The charge this entity is filling has reached the top. A separate fact from
   * the button being let go: a move that is full has nothing left to gain from
   * being held, and holding it longer than it can charge reads as the game
   * ignoring you.
   */
  charged: boolean;
  /** The opponent flies off a blow a vanish may chase (`chaseable`): the `chase` trigger. */
  chase?: boolean;
  /** Vanishes this entity has made in this combo: `chased:N`. */
  chased?: number;
  /** Frames the opponent has flown off a blow a vanish may chase: `flown:N`. */
  flown?: number;
  /** Hitstun left, held by a combo's charge counting as no end: `stun:N` (N or more). */
  stunLeft?: number;
  /** That flight about to end on the floor: `landing`. */
  landing?: boolean;
  /** The opponent's feet higher above the floor than this one's own jump rises: `high`. */
  high?: boolean;
  /**
   * The opponent is still reeling from a blow that hit him — the `combo` trigger: a charge
   * begun in the rush starts a level up. Not his combo count, which runs on
   * while he lies on the floor.
   */
  combo?: boolean;
}

/** The buttons that may have a close version, each its own `close:` trigger. */
export const CLOSE_BUTTONS = ["attack", "smash", "blast", "strike"] as const;
export type CloseButton = (typeof CLOSE_BUTTONS)[number];

/** Triggers carrying a number or a button: `frames:20`, `released:blast`. */
const COUNTED = /^(frames:\d+|health:\d+|ki:\d+|chased:\d+|flown:\d+|stun:\d+|grab:\d+|within:\d+|resting:[a-z_0-9]+|released:(attack|guard|smash|blast|strike|dash))$/;
/** `command:a4` — the move whose command is met, two hex digits (ADR 0050). */
const COMMAND = /^command:[0-9a-f]{2}$/;

/** Every trigger the runner understands, for validation and editor UI. */
export const TRIGGERS = [
  "held:fwd",
  "held:back",
  "held:up",
  "held:down",
  "pressed:attack",
  "pressed:guard",
  "pressed:smash",
  "pressed:blast",
  "pressed:strike",
  "pressed:dash",
  "held:attack",
  "held:guard",
  "held:smash",
  "held:blast",
  "held:strike",
  "held:dash",
  "held:charge",
  "held:boost",
  "animEnd",
  "stunEnd",
  "spawnEnd",
  "charged",
  "combo",
  "chase",
  "landing",
  "high",
  "pressed:boost",
  "falling",
  "nearGround",
  "landed",
  "wall",
  ...CLOSE_BUTTONS.map((b) => `close:${b}` as const),
  "grab",
  "cancelable",
  "connected",
  "blocked",
  "arrived",
  "freed",
  "ballLanded",
  "shotLanded",
  "finaleDone",
] as const;

/** A direction held with Ki pressed: a special's way in, as a command was (`startsStopped`). */
const DIRECTED = new Set(["held:fwd", "held:back", "held:down"]);

const FALLBACK_STATE: StateDef = { anim: "", vel: [0, 0], turn: false, transitions: [] };

const warned = new Set<string>();

/** `frames:N`, `released:<button>`, `health:N` (N or less), `ki:N` and `stun:N` (N or more), `grab:N` and `within:N` (under N px), or undefined for any other trigger. */
function counted(key: string, signals: Signals): boolean | undefined {
  const [kind, arg] = key.split(":");
  // how long a charge has run decides what it becomes (the Kamehameha)
  if (kind === "frames") return (signals.framesIn ?? 0) >= Number(arg);
  // latched: a charge let go stays let go, however the button moves after
  if (kind === "released") return signals.released?.has(arg) === true;
  // the cartridge's ultimates: health 80 or less ($0D:F650's condition bit)
  if (kind === "health") return signals.health !== undefined && signals.health <= Number(arg);
  // what a level of a charge costs, there to pay: `!ki:5` lets go where it cannot be
  if (kind === "ki") return signals.ki >= Number(arg);
  // vanishes so far this combo: `!chased:3` is the limit (owner, 2026-11-26)
  if (kind === "chased") return (signals.chased ?? 0) >= Number(arg);
  // how far the opponent has flown before a vanish comes out after him
  if (kind === "flown") return (signals.flown ?? 0) >= Number(arg);
  // long enough left for the crumple to go on as panting (owner, 2026-11-27)
  if (kind === "stun") return (signals.stunLeft ?? 0) >= Number(arg);
  // a command's own range for an opponent standing still, not the throw's (Galactic Gunfire's 64, $0D:F95B)
  if (kind === "grab") return signals.grabbable !== undefined && signals.grabbable < Number(arg);
  // a run that ends by the opponent, in the air or reeling too (Gotenks's a8, $20:BCC4)
  if (kind === "within") return signals.distance !== undefined && signals.distance < Number(arg);
  // resting after that very attack: another Smash may follow at once, the same one not (owner, 2026-11-30)
  if (kind === "resting") return signals.restingFrom === arg;
  return undefined;
}

function evaluate(trigger: string, input: InputSnapshot, signals: Signals): boolean {
  const negated = trigger.startsWith("!");
  const key = negated ? trigger.slice(1) : trigger;
  const count = COUNTED.test(key) ? counted(key, signals) : undefined;
  if (count !== undefined) return negated ? !count : count;
  if (COMMAND.test(key)) return input.commands?.has(key.slice("command:".length)) === !negated;
  let value: boolean;
  switch (key) {
    case "held:fwd":
      value = input.fwd;
      break;
    case "held:back":
      value = input.back;
      break;
    case "held:up":
      value = input.up;
      break;
    case "held:down":
      value = input.down;
      break;
    case "pressed:attack":
      value = input.attack;
      break;
    case "pressed:guard":
      value = input.guard;
      break;
    case "pressed:smash":
      value = input.smash;
      break;
    case "pressed:blast":
      value = input.blast;
      break;
    case "pressed:strike":
      value = input.strike;
      break;
    case "pressed:dash":
      value = input.dash;
      break;
    case "held:attack":
      value = input.holding.attack;
      break;
    case "held:guard":
      value = input.holding.guard;
      break;
    case "held:smash":
      value = input.holding.smash;
      break;
    case "held:blast":
      value = input.holding.blast;
      break;
    case "held:strike":
      value = input.holding.strike;
      break;
    case "held:dash":
      value = input.holding.dash;
      break;
    case "held:charge":
      value = input.holding.charge;
      break;
    case "held:boost":
      value = input.holding.boost;
      break;
    case "animEnd":
      value = signals.animEnded;
      break;
    case "stunEnd":
      value = signals.stunEnded;
      break;
    case "spawnEnd":
      value = signals.spawnEnded;
      break;
    case "charged":
      value = signals.charged;
      break;
    case "combo":
      value = signals.combo === true;
      break;
    case "chase":
      value = signals.chase === true;
      break;
    case "landing":
      value = signals.landing === true;
      break;
    case "high":
      value = signals.high === true;
      break;
    case "pressed:boost":
      value = input.boost === true;
      break;
    case "falling":
      value = signals.falling;
      break;
    case "nearGround":
      value = signals.nearGround;
      break;
    case "landed":
      value = signals.landed;
      break;
    case "wall":
      value = signals.walled === true;
      break;
    case "close:attack":
    case "close:smash":
    case "close:blast":
    case "close:strike":
      value = signals.close[key.slice("close:".length) as CloseButton] === true;
      break;
    case "grab":
      value = signals.grab;
      break;
    case "cancelable":
      // Connected or missed, *and* inside the window for it — the state machine
      // narrows the signal before it gets here, see StateMachine.update.
      value = signals.hitConfirmed;
      break;
    case "connected":
      value = signals.connected === true;
      break;
    case "blocked":
      value = signals.blocked === true;
      break;
    case "arrived":
      value = signals.arrived === true;
      break;
    case "freed":
      value = signals.freed === true;
      break;
    case "ballLanded":
      value = signals.ballLanded === true;
      break;
    case "shotLanded":
      value = signals.shotLanded === true;
      break;
    case "finaleDone":
      value = signals.finaleDone === true;
      break;
    default:
      if (!warned.has(key)) {
        warned.add(key);
        console.warn(`[states] unknown trigger "${key}" — never fires`);
      }
      value = signals.combo === true;
  }
  return negated ? !value : value;
}

/** A `when` fires when every trigger in it does; a lone string is a list of one. */
function fires(when: string | string[], input: InputSnapshot, signals: Signals): boolean {
  return triggersOf(when).every((t) => evaluate(t, input, signals));
}

const triggersOf = (when: string | string[]): string[] => (Array.isArray(when) ? when : [when]);

/** Whether a player asks for this transition: one of its triggers is a button, a direction or a command. */
const asked = (when: string | string[]): boolean =>
  triggersOf(when).some((t) => /^!?(pressed|held|close|command):/.test(t));

/**
 * The button a transition spent, or null. A press that started a move must not
 * start a second one when the move ends and the buffer has not expired yet, so
 * whoever owns the buffer has to know which press was used — and only this
 * module knows how a trigger is spelled.
 */
export const pressIn = (when: string | string[], input?: InputSnapshot): string | null => {
  const pressed = triggersOf(when).find((t) => t.startsWith("pressed:"));
  if (pressed) return pressed.slice("pressed:".length);
  const command = triggersOf(when).find((t) => COMMAND.test(t));
  return (command && input?.commands?.get(command.slice("command:".length))) ?? null;
};

/**
 * Which state a landed blow forces on the defender: the attacker's `onHit` if
 * its state names one, otherwise the defender's own `onGotHit` — and then the
 * air version of that, if the defender is off the ground and one is named.
 *
 * The precedence is the rule that matters — the blow outranks the body, so a
 * heavy attack can stagger someone whose default reaction is a flinch, while an
 * attack that says nothing still gets the defender's default rather than
 * nothing at all. Being airborne comes after that, because it changes only
 * *how* a chosen reaction is taken, never which one: the blow that would knock
 * you down still knocks you down in the air.
 *
 * **Severity has the last word.** A reaction that ranks below the state the
 * defender is already in is refused, and `undefined` comes back: the blow still
 * connected and still hurt, it just did not interrupt. That is what stops a jab
 * from rescuing someone mid-knockdown or standing a floored fighter up.
 */
/** Forward speed on the ground `frame` frames into a state: its `velAt`, else its `vel`. */
/** How far down his drawing is on `frame`, boxes not moved: the last `dips` entry by then. */
export function dipAt(dips: readonly [number, number][] | undefined, frame: number): number {
  return (dips ?? []).filter(([from]) => from <= frame).at(-1)?.[1] ?? 0;
}

export function stoppedByContact(def: StateDef, spent: boolean, frame: number): boolean {
  const stop = def.stopsOnContact;
  return !!stop && spent && (stop === true || frame >= stop);
}

export function groundSpeed(def: StateDef, frame: number): number {
  let speed = def.vel?.[0] ?? 0;
  for (const [at, vx] of def.velAt ?? []) if (frame >= at) speed = vx;
  return speed;
}

export function reactionFor(
  onHit: string | undefined,
  defender: StatesFile,
  current: StateDef | undefined,
  aloft = !!current?.airborne,
): string | undefined {
  const chosen = onHit ?? defender.onGotHit;
  if (chosen === undefined) return undefined;

  // No air version means the ground reaction, which is what fighters without
  // air reactions have always got. Nothing here can invent one.
  // The defender's situation picks the version; the blow already picked which
  // reaction it is. Nothing here can invent a version that was not authored.
  // `aloft`, the body's: a jump's take-off is no airborne state, and a ground
  // reaction there put him on the floor at once (Gohan, 2026-11-28)
  const redirect = aloft
    ? defender.states[chosen]?.ifAirborne
    : current?.crouching
      ? defender.states[chosen]?.ifCrouching
      : undefined;
  const name = redirect ?? chosen;

  // Severity is the last word. Undefined means the blow lands — it costs health
  // and makes its noise — but changes nothing: the defender keeps falling on
  // the arc they were already on, or stays on the floor.
  const rank = defender.states[name]?.rank ?? 0;
  return rank >= (current?.rank ?? 0) ? name : undefined;
}

/**
 * Which block reaction covers a blow arriving right now: the stance's own if it
 * declares one, otherwise the fighter's default. Undefined means this fighter
 * cannot block at all.
 *
 * It reads the state rather than the attack because how you cover is a fact
 * about you: the same jab is blocked standing or crouching.
 */
export function guardStateFor(
  current: StateDef | undefined,
  file: StatesFile | null | undefined,
): string | undefined {
  const name = current?.guard ?? file?.onGuard;
  return name !== undefined && file?.states[name] ? name : undefined;
}

export class StateMachine {
  /** Name of the state the entity is in. */
  current: string;
  /**
   * The attack button this frame's update consumed — by a state change or a
   * `queued` transition kept — or null; the name alone
   * (`"smash"`), not the trigger it was spelled with. A press that started a
   * move must not start a second one when the move ends and the buffer has not
   * expired yet, so whoever owns the buffer has to be told what was used. Once
   * a transition can require several triggers at once there is no single
   * "trigger that fired" to report, and this was the only thing anyone wanted
   * from it.
   */
  pressSpent: string | null = null;

  /** The state just entered was begun by a button or a command, as a move ≥ `90` is: the dash is not one. */
  get startedByButton(): boolean {
    return this.startedByCommand || (this.pressSpent !== null && this.pressSpent !== "dash");
  }

  /**
   * The state just entered was asked for by a command — a special, which the
   * original starts stopped ($0D:F11E → $0D:D7A0: vx, vy and the shove 0).
   */
  startedByCommand = false;

  /**
   * The state just entered starts him stopped: a special, by a command or by a
   * direction + Ki, which stands in for the commands (`combat.md`) — Galactic
   * Gunfire out of a jump would otherwise rise along it.
   */
  startsStopped = false;

  /** The state just entered was asked for by forward or back + Ki: a special a combo may hold him for (`combat/superFlash.ts`); not down + Ki, the ultimate. */
  startedBySideKi = false;

  /** The button of the last command taken: it stays through the states the move goes on in. */
  commandPress: string | null = null;

  /** The move he is in was begun by down + Ki, the ultimate: kept through the states it goes on in by itself — no combo break against it. */
  inUltimate = false;

  /**
   * The move he is in, one token per move: new where a player asked for the
   * state (a button, a direction, a command) or something forced it, kept
   * through the states the move goes on to by itself — its later hits are
   * the same blow to the relaunch budget (`Combo.relaunch`).
   */
  move: object = {};

  /**
   * Frames this state has run. Only used by the cancel windows, and counted
   * here rather than in the entity so the rule can be tested without a renderer.
   */
  private elapsed = 0;
  /**
   * Frames its animation had played when this state took it over where it stood
   * (a charge's level off its ender): the cancel window is the animation's, so
   * it counts from there. Nothing else does — `frames:N` is the state's own.
   */
  private animAt = 0;
  /** Buttons let go since this state began — `released:`. */
  private released = new Set<string>();
  /** A `queued` transition whose `when` has held in this state, waiting for animEnd. */
  private queued: Transition | null = null;

  /**
   * The buttons a cancel of this state asks for, pressed since it began: kept
   * until the cancel window opens rather than for the buffer's 12 frames, so
   * every press during a blow is one more blow (owner, 2026-11-24).
   */
  private kept = new Set<string>();
  /**
   * Of `kept`, what the state before kept and did not use: one state on, no
   * further. A, A, A, back + S mashed: the S comes while the third A waits,
   * and is A3's to cancel into, not lost with A2 (owner, 2026-11-27).
   */
  private handedOn = new Set<string>();

  /**
   * `anims` is only read for when a swing misses; without them a miss is
   * never cancellable, which is what a test about something else wants.
   */
  constructor(
    private readonly file: StatesFile,
    private readonly anims: Readonly<Record<string, AnimSteps>> = {},
  ) {
    this.current = file.states[file.initial] ? file.initial : Object.keys(file.states)[0] ?? "";
  }

  /** Where a kept `queued` transition will go when the animation ends, or null. */
  get queuedTo(): string | null {
    return this.queued?.to ?? null;
  }

  /** Definition of the current state (a harmless empty state if unknown). */
  get def(): StateDef {
    return this.file.states[this.current] ?? FALLBACK_STATE;
  }

  /**
   * Enter a state regardless of transitions — the engine's override, used when
   * something happens *to* the entity (getting hit). Returns false if the state
   * does not exist.
   */
  force(name: string): boolean {
    if (!this.file.states[name]) return false;
    this.enter(name);
    this.move = {};
    this.inUltimate = false;
    return true;
  }

  private enter(name: string): void {
    this.startedByCommand = false;
    this.startsStopped = false;
    this.startedBySideKi = false;
    this.current = name;
    this.elapsed = 0;
    this.animAt = 0;
    this.released = new Set();
    this.queued = null;
    this.kept = new Set();
    this.handedOn = new Set();
  }

  /**
   * Put the state's clock at `frame` as the next update will see it — a
   * handler setting its move's frame ($44), or holding it (`Entity.holdClock`).
   */
  setFrame(frame: number): void {
    this.elapsed = frame - 1;
  }

  /** This state took its animation over `frames` in, where the last one left it (`animAt`). */
  tookOverAt(frames: number): void {
    this.animAt = frames;
  }

  /**
   * Advance one game frame: at most one transition, and the state it enters
   * one more (`entered`) — never more, so a loop of states cannot spin.
   *
   * @returns the new state's name if it changed, else null.
   */
  update(input: InputSnapshot, signals: Signals): string | null {
    this.elapsed++;
    return this.choose(input, signals, false);
  }

  /**
   * The state just entered reads its input on the frame it began — the first
   * frame a fighter can act takes what he asked for, so the buffer keeps a
   * press as long as it says, and a move ending loses no frame before the next.
   *
   * Only transitions a player asks for (a button, a direction, a command): the
   * signals that began this state — a landing, an animation's end — would
   * otherwise carry it straight through the next state too. The clock does
   * not move; `update` still counts the state's first frame. Called once per
   * frame at most, by whoever made the transition, so it cannot loop.
   */
  entered(input: InputSnapshot, signals: Signals): string | null {
    return this.choose(input, signals, true);
  }

  private choose(input: InputSnapshot, signals: Signals, entering: boolean): string | null {
    for (const [button, down] of Object.entries(input.holding)) if (!down) this.released.add(button);
    // The signal is narrowed once, here, rather than at every transition: from
    // "connected" to "may be cancelled now", which a miss can be too.
    const now: Signals = {
      ...signals,
      hitConfirmed: this.cancelable(signals.hitConfirmed),
      connected: signals.hitConfirmed,
      framesIn: this.elapsed,
      released: this.released,
    };
    this.pressSpent = null;
    if (this.queued && now.animEnded) return this.take(this.queued, null);
    const withKept = this.keep(input);
    for (const t of [...borrowed(this.file, this.def, this.elapsed), ...(this.def.transitions ?? [])]) {
      if (t.queued && (this.queued || this.elapsed < t.queued.from)) continue;
      if (entering && !asked(t.when)) continue;
      const cancel = triggersOf(t.when).includes("cancelable");
      if (!fires(t.when, cancel ? withKept : input, now)) continue;
      if (!this.file.states[t.to]) {
        if (!warned.has(t.to)) {
          warned.add(t.to);
          console.warn(`[states] transition to unknown state "${t.to}" — ignored`);
        }
        continue;
      }
      // A special nobody can pay for does not come out. Checked here rather
      // than in the entity so that the *next* transition still gets its turn:
      // the move is simply not among the options this frame.
      if ((this.file.states[t.to].cost ?? 0) > signals.ki) continue;
      // Back into itself only when its animation ended, which plays it again —
      // a loop that runs while something holds and finishes its pass after:
      // the original's charge. Without `animEnd` it would restart every frame.
      if (t.queued) {
        this.queued = t;
        this.pressSpent = pressIn(t.when, input);
        continue;
      }
      // Into itself otherwise, it stays and spends the press: one asking for
      // what still rests asks nothing (`aimsIn`), and comes to nothing after.
      if (t.to === this.current && !triggersOf(t.when).includes("animEnd")) {
        this.pressSpent = pressIn(t.when, input);
        return null;
      }
      return this.take(t, pressIn(t.when, cancel ? withKept : input));
    }
    return null;
  }

  /** `input` with the buttons kept for this state's cancels pressed; a new one is kept, and spent. */
  private keep(input: InputSnapshot): InputSnapshot {
    for (const t of this.def.transitions ?? []) {
      if (!triggersOf(t.when).includes("cancelable")) continue;
      const button = pressIn(t.when, input);
      if (button && (input as unknown as Record<string, unknown>)[button] === true && !this.kept.has(button)) {
        this.kept.add(button);
        this.pressSpent = button;
      }
    }
    const kept = Object.fromEntries([...this.kept].map((b) => [b, true]));
    return { ...input, ...kept };
  }

  /**
   * A command that follows a blow landing, asked in its hit pause as the
   * cartridge's handlers ask ($20:E06E): the pause stops the state's clock, not
   * this. `commands` is what the pad has met. The new state's name, or null.
   */
  commandInPause(commands: ReadonlyMap<string, string>): string | null {
    for (const t of this.def.transitions ?? []) {
      const keys = triggersOf(t.when);
      const command = keys.find((k) => k.startsWith("command:"));
      if (!command || !keys.includes("connected")) continue;
      const button = commands.get(command.slice("command:".length));
      if (button !== undefined) return this.take(t, button);
    }
    return null;
  }

  /** Whether this state has a command to ask in a hit pause. */
  get asksInPause(): boolean {
    return (this.def.transitions ?? []).some((t) => {
      const keys = triggersOf(t.when);
      return keys.includes("connected") && keys.some((k) => k.startsWith("command:"));
    });
  }

  private take(t: Transition, press: string | null): string {
    const unused = [...this.kept].filter((b) => b !== press && !this.handedOn.has(b));
    this.enter(t.to);
    this.kept = new Set(unused);
    this.handedOn = new Set(unused);
    const triggers = triggersOf(t.when);
    if (asked(t.when)) {
      this.move = {};
      this.inUltimate = triggers.includes("pressed:blast") && triggers.includes("held:down") && !triggers.includes("held:fwd") && !triggers.includes("held:back");
    }
    this.startedByCommand = triggers.some((k) => k.startsWith("command:"));
    this.startsStopped = this.startedByCommand || (triggers.includes("pressed:blast") && triggers.some((k) => DIRECTED.has(k)));
    this.startedBySideKi = triggers.includes("pressed:blast") && (triggers.includes("held:fwd") || triggers.includes("held:back"));
    if (this.startedByCommand) this.commandPress = press;
    this.pressSpent = press;
    return this.current;
  }

  /**
   * May this attack be cancelled now. A blow that connected may from its first
   * frame after the hit pause — the pause stops this clock, so that is the next
   * `update`; one that missed waits out its swing (`cancelWindow`), which is
   * what punishes a string thrown at nothing. A blow of several hits (`rehit`)
   * waits too, or the cancel would cut off its own later hits. `cancelBy`
   * closes both, but never before a miss's window opens: one narrowed for a
   * combo keeps that one frame, so a string thrown at nothing goes on to its
   * end (owner, 2026-11-29) — a press kept from earlier waits for it.
   */
  private cancelable(connected: boolean): boolean {
    const by = this.def.cancelBy;
    const window = cancelWindow(this.anims[this.def.anim], by);
    const at = this.elapsed + this.animAt;
    if (window === null) return connected && (by === undefined || at <= by);
    if (connected && this.def.rehit === undefined) return at <= window[1];
    return at >= window[0] && at <= Math.max(window[1], window[0]);
  }
}

// --- validation ----------------------------------------------------------

export interface Validation {
  /** Broken data: the state machine will not behave as authored. */
  errors: string[];
  /** Suspicious but runnable — usually a typo somewhere else. */
  warnings: string[];
}

/**
 * Check a hand-authored `states.json` against the entity's animations.
 *
 * States are authored as text for now (ADR 0013), so the one real
 * risk is a silent typo in a cross-reference: an animation or target state that
 * does not exist. Both the game (at load) and the editor's States tab run this,
 * so the same mistake is reported the same way in both places.
 */
/** What the validator needs to know about an animation. */
export interface AnimInfo {
  loop: boolean;
  steps?: readonly { boxes?: readonly { type: string }[] }[];
}

/** The spark a blow leaves when neither its state nor its file names one. */
export const DEFAULT_HIT_FX = "hit_spark";

/**
 * The spark a blow of this state leaves: its own, else the file's, else
 * `DEFAULT_HIT_FX` — and blocked, the file's `guardFx` before any of them.
 */
export function hitFxOf(def: StateDef | undefined, file: StatesFile | null | undefined, blocked = false): string {
  return (blocked ? file?.guardFx : undefined) ?? def?.hitFx ?? file?.hitFx ?? DEFAULT_HIT_FX;
}

/**
 * Every spawn an entity's states can ask for, so the game loads exactly those.
 *
 * The file's default sparks, landed and blocked, are always included: a state
 * that names no `hitFx` still leaves one, and an attack that forgot to say which one is the normal
 * case rather than the exception.
 */
export function effectsNamed(
  states: StatesFile | null | undefined,
  anims: Readonly<Record<string, { steps?: readonly { spawns?: readonly { name: string }[] }[] }>> = {},
): string[] {
  const names = new Set<string>([hitFxOf(undefined, states), hitFxOf(undefined, states, true)]);
  // and what an animation's steps put out themselves (`Step.spawns`)
  for (const anim of Object.values(anims)) for (const step of anim.steps ?? []) for (const s of step.spawns ?? []) names.add(s.name);
  for (const def of Object.values(states?.states ?? {})) {
    if (def.hitFx) names.add(def.hitFx);
    if (def.burstsInto) names.add(def.burstsInto);
    if (def.groundFx) names.add(def.groundFx);
    if (def.trail) names.add(def.trail.fx);
    if (def.throwsFoe?.fx) names.add(def.throwsFoe.fx.name);
    for (const fx of def.grab?.launch.fx ?? []) names.add(fx.name);
    for (const strike of def.grab?.strikes ?? []) names.add(strike.fx);
    if (def.seize?.sparks?.length) names.add("hit_spark");
    if (def.seize?.bursts) names.add(def.seize.bursts.fx);
    if (def.seize?.release.fx) names.add(def.seize.release.fx);
    if (def.seize?.finale) names.add(def.seize.finale.fx);
    if (def.seize?.ball) for (const fx of [def.seize.ball.fx, def.seize.ball.shadow, def.seize.ball.burst]) names.add(fx);
  }
  return [...names];
}

/** Every projectile an entity's states can fire, so the game loads those too. */
export function spawnsNamed(states: StatesFile | null | undefined): string[] {
  const names = new Set<string>();
  for (const def of Object.values(states?.states ?? {})) {
    if (def.fires) names.add(def.fires.spawn);
    for (const w of def.fires?.with ?? []) names.add(w.spawn);
    for (const a of def.fires?.also ?? []) if (a.spawn) names.add(a.spawn);
    for (const name of def.landsAs ?? []) names.add(name);
  }
  return [...names];
}

/**
 * What is wrong with a states file. Not here, though once it was: a state
 * nothing transitions to, one with no way out, an airborne one that never asks
 * for the floor, a step with no hurt box. A fighter's states are the
 * cartridge's, entered from outside — by a blow, the round, a journey, the
 * opponent's throw — and its poses untouchable where the original's are, so
 * on every fighter those fired by the hundred on states that are right.
 */
export function validateStates(authored: StatesFile, anims: Record<string, AnimInfo>): Validation {
  // Types are checked as written; everything else as the engine will run it.
  const errors: string[] = hitTypeErrors(authored);
  const warnings: string[] = [];
  const file = withHitTypes(authored);
  const states = file?.states ?? {};
  const names = Object.keys(states);

  if (names.length === 0) {
    errors.push("no states defined");
    return { errors, warnings };
  }

  if (!file.initial) {
    errors.push(`"initial" is missing (expected one of: ${names.join(", ")})`);
  } else if (!states[file.initial]) {
    errors.push(`initial state "${file.initial}" does not exist`);
  }

  if (file.onGotHit !== undefined && !states[file.onGotHit]) {
    errors.push(`onGotHit state "${file.onGotHit}" does not exist`);
  }

  if (file.onGuard !== undefined && !states[file.onGuard]) {
    errors.push(`onGuard state "${file.onGuard}" does not exist`);
  }

  if (file.onTired !== undefined && !states[file.onTired]) {
    errors.push(`onTired state "${file.onTired}" does not exist`);
  }

  if (file.onRelease !== undefined && !states[file.onRelease]) {
    errors.push(`onRelease state "${file.onRelease}" does not exist`);
  }

  for (const [role, names] of Object.entries(file.round ?? {})) {
    for (const name of [names].flat()) if (!states[name]) errors.push(`round.${role} state "${name}" does not exist`);
  }

  for (const [name, def] of Object.entries(states)) {
    if (def.guard !== undefined && !states[def.guard]) {
      errors.push(`state "${name}": guard state "${def.guard}" does not exist`);
    }
  }

  // A block that does not block the way it already is stands the defender up
  // mid-string: the second blow of a blocked sequence arrives while they are
  // still in the first block, and a block naming no `guard` of its own falls
  // back to the file's. Found on 2026-08-22 by a crouching guard turning into
  // a standing one on the second hit.
  const blocks = new Set<string>(
    [file.onGuard, ...Object.values(states).map((d) => d.guard)].filter(
      (n): n is string => n !== undefined && n in states,
    ),
  );
  for (const name of blocks) {
    const covers = states[name].guard ?? file.onGuard;
    if (covers !== name) {
      warnings.push(
        `state "${name}" is a block, but blocking again from it goes to ` +
          `"${covers ?? "nothing"}" — a blocked string would change stance mid-way`,
      );
    }
  }

  for (const [name, def] of Object.entries(states)) {
    const where = `state "${name}"`;

    const anim = def.anim ? anims[def.anim] : undefined;
    if (!def.anim) {
      errors.push(`${where}: no "anim"`);
    } else if (!anim) {
      errors.push(`${where}: unknown animation "${def.anim}"`);
    }
    if (def.fallAnim !== undefined && !anims[def.fallAnim]) errors.push(`${where}: unknown "fallAnim" "${def.fallAnim}"`);
    if (def.blast && !(def.blast.from <= def.blast.to)) errors.push(`${where}: "blast" needs "from" no later than "to"`);
    if (def.sends !== undefined && !WAYS.includes(def.sends)) errors.push(`${where}: "sends" is one of ${WAYS.join(", ")}`);

    // A state whose only way out is animEnd, playing a looping animation, is a
    // soft-lock: the animation never ends, so the entity never leaves. Easy to
    // create by forgetting to untick "loop" on an attack or a hit reaction.
    const exits = def.transitions ?? [];
    if (exits.length > 0 && anim?.loop && exits.every((t) => t.when === "animEnd")) {
      warnings.push(
        `${where}: can never be left — animation "${def.anim}" loops, so animEnd never fires`,
      );
    }

    // A reaction lives on the *defender*, so a name this entity does not define
    // is only wrong once every fighter is expected to implement the vocabulary.
    // A warning until then — but a typo here fails silently, which is worse than
    // most, because the attack still connects and simply does nothing visible.
    if (def.onHit !== undefined && !states[def.onHit]) {
      warnings.push(
        `${where}: onHit reaction "${def.onHit}" is not a state of this entity — ` +
          `fine only if every opponent defines it`,
      );
    }

    // Unlike `onHit`, this names a state of *this* entity, so a missing one is
    // an error rather than a warning. A version that is not itself airborne
    // would drop the defender to the floor on the frame it starts — the exact
    // failure `ifAirborne` exists to prevent.
    if (def.ifAirborne !== undefined) {
      const air = states[def.ifAirborne];
      if (!air) {
        errors.push(`${where}: ifAirborne "${def.ifAirborne}" is not a state`);
      } else if (!air.airborne) {
        warnings.push(
          `${where}: ifAirborne "${def.ifAirborne}" is not airborne — ` +
            `an entity sent there mid-jump snaps to the ground`,
        );
      }
    }

    if (def.ifHitAgain !== undefined) {
      const problem = hitAgainProblem(def.ifHitAgain, (name) => !!states[name]);
      if (problem) errors.push(`${where}: ${problem}`);
    }

    // Same shape as `ifAirborne`, and the same failure it exists to prevent:
    // a version that is not itself low stands the defender up on the frame it
    // starts, which is the whole thing being fixed.
    if (def.ifCrouching !== undefined) {
      const low = states[def.ifCrouching];
      if (!low) {
        errors.push(`${where}: ifCrouching "${def.ifCrouching}" is not a state`);
      } else if (!low.crouching) {
        warnings.push(
          `${where}: ifCrouching "${def.ifCrouching}" is not itself crouching — ` +
            `the next blow of a string would stand the defender up`,
        );
      }
    }

    if (def.hitstop !== undefined && (typeof def.hitstop !== "number" || def.hitstop < 0)) {
      errors.push(`${where}: "hitstop" must be a number of game frames, 0 or more`);
    }

    if (def.cancelBy !== undefined && (typeof def.cancelBy !== "number" || def.cancelBy < 0)) {
      errors.push(`${where}: "cancelBy" must be a frame of this state, 0 or more`);
    }
    for (const [at, c] of def.screen ?? []) {
      if (!Number.isInteger(at) || at < 0 || !["dim", "bright", "white", "restore"].includes(c)) {
        errors.push(`${where}: "screen" takes [frame, "dim" | "bright" | "white" | "restore"], not [${at}, ${c}]`);
      }
    }
    if (def.lasts !== undefined && !(Number.isInteger(def.lasts) && def.lasts >= 1)) {
      errors.push(`${where}: "lasts" must be a whole number of frames, 1 or more`);
    }
    if (def.loopEvery !== undefined && (typeof def.loopEvery !== "number" || def.loopEvery < 1)) {
      errors.push(`${where}: "loopEvery" must be a number of game frames, 1 or more`);
    }
    if (def.loopEvery !== undefined && def.loopSound === undefined) {
      warnings.push(`${where}: "loopEvery" with no "loopSound" — nothing is being repeated`);
    }
    if (def.ki !== undefined && typeof def.ki !== "number") {
      errors.push(`${where}: "ki" must be a number — gained per frame, spent when negative`);
    }
    if (def.rehit !== undefined && (typeof def.rehit !== "number" || def.rehit < 0)) {
      errors.push(`${where}: "rehit" must be a number of game frames, 0 or more`);
    }
    if (def.hitstun !== undefined && (typeof def.hitstun !== "number" || def.hitstun < 0)) {
      errors.push(`${where}: "hitstun" must be a number of game frames, 0 or more`);
    }

    // a bolt that bursts on the floor is ended there by `Projectiles`, not by a transition
    if (def.burstsAbove !== undefined && (typeof def.burstsAbove !== "number" || (!def.burstsInto && !def.landsAs?.length))) {
      errors.push(`${where}: "burstsAbove" needs a number of game px and a "burstsInto" or "landsAs" to leave there`);
    }

    if (def.damage !== undefined && (typeof def.damage !== "number" || def.damage < 0)) {
      errors.push(`${where}: "damage" must be a number, 0 or more`);
    }
    // A typed blow is already refused by hitTypeErrors, with a better message.
    const strikes = anim?.steps?.some((s) => s.boxes?.some((b) => b.type === "hit"));
    if (strikes && def.damage === undefined && def.type === undefined) {
      errors.push(`${where}: its animation has a hit box, so it needs "damage" — 0 for a blow that only moves`);
    }

    if (
      def.vel !== undefined &&
      (!Array.isArray(def.vel) || def.vel.length !== 2 || def.vel.some((v) => typeof v !== "number"))
    ) {
      errors.push(`${where}: "vel" must be two numbers, e.g. [0.83, 0]`);
    }
    if (
      def.velAt !== undefined &&
      (!Array.isArray(def.velAt) ||
        def.velAt.some((p, i) => !Array.isArray(p) || p.length !== 2 || p.some((v) => typeof v !== "number") ||
          (i > 0 && p[0] <= def.velAt![i - 1][0])))
    ) {
      errors.push(`${where}: "velAt" must be [frame, px per frame] pairs with the frames rising, e.g. [[14, 2.375]]`);
    }
    const air = airProblem(def.air);
    if (air) errors.push(`${where}: ${air}`);
    const balls = def.ball === undefined ? [] : Array.isArray(def.ball) ? def.ball : [def.ball];
    if (balls.some((b) => !Array.isArray(b.at) || b.at.length !== 2 || typeof b.grow !== "number")) {
      errors.push(`${where}: "ball" needs "at" as two numbers and "grow", e.g. { "at": [-10, -38], "grow": 2 }`);
    }
    if (
      def.band !== undefined &&
      (!Array.isArray(def.band.from) || typeof def.band.size !== "number" || typeof def.band.max !== "number")
    ) {
      errors.push(`${where}: "band" needs "from" as two numbers, "size" and "max"`);
    }
    errors.push(...inputsOfErrors(where, def, authored));
    if (def.glow !== undefined && (!Number.isInteger(def.glow) || def.glow < 0)) errors.push(`${where}: "glow" is the state's frame it starts on, 0 or more`);
    if (def.win !== undefined && (!Number.isInteger(def.win) || def.win < 0)) errors.push(`${where}: "win" is the state's frame it starts on, 0 or more`);
    if (def.turnFrom !== undefined && (!Number.isInteger(def.turnFrom) || def.turnFrom < 0)) errors.push(`${where}: "turnFrom" is the state's frame it starts on, 0 or more`);
    const moves = def.endsWithMove;
    if (moves !== undefined && moves !== true && !(Array.isArray(moves) && moves.every((m) => /^[0-9a-f]{2}$/.test(m)))) {
      errors.push(`${where}: "endsWithMove" is true or a list of move ids, two hex digits each`);
    }
    const steps = anim?.steps?.length;
    if (def.holdStep !== undefined && (!Number.isInteger(def.holdStep) || def.holdStep < 0 || (steps !== undefined && def.holdStep >= steps))) {
      errors.push(`${where}: "holdStep" must be a step of its animation, 0 to ${(steps ?? 1) - 1}`);
    }
    if (def.holdFrames !== undefined && (def.holdStep === undefined || !Number.isInteger(def.holdFrames) || def.holdFrames < 1)) {
      errors.push(`${where}: "holdFrames" must be a whole number of frames, on a state with a "holdStep"`);
    }
    if (def.turnsBy !== undefined && !states[def.turnsBy]) {
      errors.push(`${where}: "turnsBy" names "${def.turnsBy}", which is not a state`);
    }
    if (def.fires?.also?.some((a) => !Array.isArray(a.at) || a.at.length !== 2)) {
      errors.push(`${where}: each of "fires.also" needs an "at" of [x, y]`);
    }
    const lift = def.grab?.lift;
    if (lift && (!Number.isInteger(lift.from) || lift.from < 0 || !Number.isInteger(lift.px) || lift.px < 1)) {
      errors.push(`${where}: "grab.lift" needs "from" and "px", whole numbers, e.g. { "from": 10, "px": 40 }`);
    }
    if (
      def.shake !== undefined &&
      (!Number.isInteger(def.shake.pattern) || def.shake.pattern < 0 || def.shake.pattern >= SHAKE_PATTERNS ||
        !Number.isInteger(def.shake.frames) || def.shake.frames < 1)
    ) {
      errors.push(`${where}: "shake" needs "pattern" 0 to ${SHAKE_PATTERNS - 1} and "frames" 1 or more, e.g. { "pattern": 1, "frames": 8 }`);
    }
    if (def.shove !== undefined && typeof def.shove !== "number") {
      errors.push(`${where}: "shove" must be a number of px per frame, e.g. -3`);
    }
    if (def.shoveFor !== undefined && (!Number.isInteger(def.shoveFor) || def.shoveFor < 1)) {
      errors.push(`${where}: "shoveFor" must be a whole number of frames`);
    }

    // Unlike `vel`, a component may be null — that means "keep this axis".
    if (
      def.launch !== undefined &&
      (!Array.isArray(def.launch) ||
        def.launch.length !== 2 ||
        def.launch.some((v) => v !== null && typeof v !== "number"))
    ) {
      errors.push(`${where}: "launch" must be two numbers or nulls, e.g. [null, -2.4]`);
    }

    const rebound = def.rebound;
    if (rebound !== undefined && !(rebound.share > 0 && rebound.min > 0 && def.airborne)) {
      errors.push(`${where}: "rebound" needs a share and a min above 0, in an airborne state, e.g. { "share": 0.25, "min": 2 }`);
    }

    if (def.rank !== undefined && (typeof def.rank !== "number" || def.rank < 0)) {
      errors.push(`${where}: "rank" must be a number, 0 or more`);
    }

    if (def.relaunch !== undefined && typeof def.relaunch !== "boolean") {
      errors.push(`${where}: "relaunch" must be true or false`);
    }

    if (def.guarding !== undefined && typeof def.guarding !== "boolean") {
      errors.push(`${where}: "guarding" must be true or false`);
    }
    if (def.braces !== undefined && (typeof def.braces !== "number" || def.braces < 0)) {
      errors.push(`${where}: "braces" must be ki a blow, 0 or more`);
    }
    // What makes a combo a combo: a fighter a blow already holds cannot answer
    // the next one. All three scalings exist to end a sequence the victim cannot
    // escape, and a reaction that blocks would make every one escapable.
    if (def.guarding && (def.rank ?? 0) > 0) {
      errors.push(`${where}: a reaction (rank ${def.rank}) cannot be "guarding"`);
    }

    if (def.throwsFoe && !(def.throwsFoe.reaction in file.states)) {
      errors.push(`${where}: throwsFoe's reaction "${def.throwsFoe.reaction}" does not exist`);
    }
    if (def.frees !== undefined && (!Number.isInteger(def.frees) || def.frees < 1)) {
      errors.push(`${where}: "frees" must be a frame of the state, 1 or more`);
    }
    if (def.pushless !== undefined && typeof def.pushless !== "boolean") {
      errors.push(`${where}: "pushless" must be true or false`);
    }
    if (def.invulnerable !== undefined && typeof def.invulnerable !== "boolean") {
      errors.push(`${where}: "invulnerable" must be true or false`);
    }


    // A relaunch is a blow allowed to lift a body twice, so one that cannot lift
    // at all is a line that does nothing — usually the flag put on the wrong
    // state of a pair, which is invisible until a juggle refuses to end.
    if (def.relaunch && def.onHit && !(states[def.onHit]?.launch || states[def.onHit]?.ifAirborne)) {
      warnings.push(
        `${where}: "relaunch" but its reaction "${def.onHit}" neither launches nor has an air version`,
      );
    }

    (def.transitions ?? []).forEach((t, i) => {
      const at = `${where}, transition ${i}`;
      const triggers = t.when === undefined ? [] : triggersOf(t.when);
      if (triggers.length === 0) {
        errors.push(`${at}: no "when" trigger`);
      }
      for (const trigger of triggers) {
        const key = trigger?.startsWith("!") ? trigger.slice(1) : trigger;
        if (!key) {
          errors.push(`${at}: no "when" trigger`);
        } else if (!(TRIGGERS as readonly string[]).includes(key) && !COUNTED.test(key) && !COMMAND.test(key)) {
          errors.push(`${at}: unknown trigger "${key}" (known: ${TRIGGERS.join(", ")})`);
        }
      }
      if (t.queued && !(Number.isInteger(t.queued.from) && t.queued.from >= 0)) {
        errors.push(`${at}: "queued.from" must be a frame, 0 or more`);
      }
      if (t.queued && triggers.includes("animEnd")) {
        errors.push(`${at}: "queued" with animEnd — it is taken at animEnd already`);
      }
      if (!t.to) {
        errors.push(`${at}: no "to" state`);
      } else if (!states[t.to]) {
        errors.push(`${at}: unknown target state "${t.to}"`);
      }
    });
  }

  return { errors, warnings };
}
