import { Container, Graphics, Sprite } from "pixi.js";
import { aimSpeed, aimsOn } from "./aim";
import { alsoFired } from "./alsoFired";
import { landingPose } from "./landingPose";
import { heldTurn, staysOnStep } from "./heldStep";
import { blockOf, braceToll } from "./block";
import { Boost } from "./boost";
import { Afterimage, APPEAR_FRAMES, dithered } from "../fx/dissolve";
import { DITHER_LEVELS } from "../fx/dither";
import { faceOpponent } from "./turning";
import { applyAir, fall, ON_GROUND, type AirSetting } from "./air";
import { hitAgain } from "./hitAgain";
import type { ShakeDef } from "../camera/shake";
import { OWN_COLOURS } from "../arena/arenaFile";
import type { Way } from "../arena/ways";
import type { Anim, Box, EntityDef, Step } from "./entityDef";
import { boxToWorld, type Placement, type WorldRect } from "../combat/hit";
import type { SoundPlayer } from "../audio/playback";
import { activeBall, BALL_COLOUR, nextRadius } from "../combat/ball";
import { HitLight, PILLAR_HEIGHT } from "../combat/hitLight";
import { bandHeights, type BandDef } from "../combat/band";
import { reboundSpeed } from "../combat/rebound";
import { blinkOn, burnVariant, CHARGE_VARIANT, paletteVariant, shimmerVariant, shockVariant, markedVariant, runVariant } from "../combat/palettes";
import { Combo } from "../combat/combo";
import { chaseLaunch, jumpPeak } from "../combat/chaseLaunch";
import { appearAt } from "../combat/appearAt";
import { Fatigue, type FatigueTuning } from "../combat/fatigue";
import { isCounter } from "../combat/counter";
import { isRushBlow } from "../combat/rushSlots";
import { KI_PER_RUSH, KI_REGEN, rushKi } from "../combat/kiGain";
import { armFor, attacks, counterFatigue, counterFrom, CounterWindow, type CounterTuning } from "../combat/counterWindow";
import { ballHeldFor, BLAST_GUARD_FATIGUE, blastCircle, type BlastCircle, BURST_COST, roundOf, BURST_FATIGUE, BurstAsk, holds, mayBurst, nearestEdge, shoveToClear } from "../combat/burst";
import { SHOCK_LOOK } from "../fx/shockLook";
import { AuraView, grownBy } from "../fx/auraView";
import { ShockView } from "../fx/shockView";
import { withHitTypes } from "../combat/hitTypes";
import { Swing } from "../combat/swing";
import { shoveAfter } from "../combat/knockback";
import { pressedSpeed } from "../combat/push";
import { shadowFrame, shadowSize } from "./shadow";
import { trailAt } from "./trail";
import { pillarAt, type PillarDef } from "../combat/pillar";
import { outOfReach } from "../combat/hitGate";
import { NO_ASK, stunAfter, type StunAsk } from "../combat/stunHold";
import { moveStep } from "../fx/follow";
import { hoverOffset, quiverOffset, soundsOn } from "./hover";
import type { ScreenCue } from "../screen";
import type { FinaleDef } from "../match/finale";
import { wornDamage } from "../match/shotsMeet";
import { moveOf, type Shoved } from "../combat/corner";
import { approachSpeed, rushing, rushStep } from "./approach";
import { afterDefence, type ScalingTuning } from "../combat/scaling";
import { AttackRest } from "../combat/attackRest";
import { FLASH_HOLD, SuperFlash } from "../combat/superFlash";
import { InputBuffer } from "../input/buffer";
import { commandsMet, padFrame, PadHistory, tablesFor } from "../input/command";
import { DoubleTap } from "../input/doubleTap";
import { pressedNames, stickLine } from "../input/padLine";
import { InputHistory } from "../input/history";
import {
  dipAt, groundSpeed, stoppedByContact,
  hitFxOf,
  reactionFor,
  StateMachine,
  type CloseButton,
  type Held,
  type InputSnapshot,
  type SeizeDef,
  type Signals,
  type GrabDef,
  type RoundStates,
  type StateDef,
  type StatesFile,
} from "./states";

/**
 * One live entity in the world: sprite + animation playback + state machine +
 * position/facing. Several instances share one `EntityDef` (two Gokus are two
 * entities, one definition). Everything that runs per game frame for a fighter
 * lives here.
 */

/** Movement input in **world** terms; the entity maps it to forward/back. */
export interface WorldInput {
  left: boolean;
  right: boolean;
  up: boolean;
  /** Down arrow — held, like up. */
  down: boolean;
  /**
   * The buttons — Burst Limit's attack, guard, smash and ki blast (`blast`,
   * because `ki` is the meter), then the original's X (`strike`) and L/R
   * (`dash`). Each went down **this frame** (edge, not held).
   */
  attack: boolean;
  guard: boolean;
  smash: boolean;
  blast: boolean;
  strike: boolean;
  dash: boolean;
  /** Burst Limit has no button for it: its ki fills by itself. Ours is held (LB). */
  charge: boolean;
  /** Held with a move that charges, it has the whole charge at once, for ki (RB, `combat/smashCharge.ts`). */
  boost: boolean;
  /**
   * Whether each button is **still down**, which the edges above cannot say.
   * A stance you hold — charging, the guard, a dash — is read here, never from
   * an edge, which is gone the frame after.
   */
  holding: Held;
}


/** What a fighter needs to know of the other one: where he stands, and whether he could be thrown. */
/** Frames from an RB to the vanish's hold on the opponent: he falls on through them (`outOfReachSoon`). */
const HOLD_LAG = 3;

export interface Opponent {
  x: number;
  /** Where his feet are, in world px: a vanish comes out at his height. */
  y?: number;
  throwable: boolean;
  airborne: boolean;
  groundVx: number;
  /** Still reeling from a blow that hit him: not blocking one, nor lying where one left him. */
  stunned?: boolean;
  /** Flying off a blow a vanish may chase (`chaseable`). */
  chaseable?: boolean;
  /** No blow touches him now, or will by the time a vanish holds him (`combat/hitGate.ts`): it would come out at nothing. */
  outOfReachSoon?: boolean;
  /** Frames he has flown so, none when not (`flown:N`). */
  flown?: number;
  /** Gone in a vanish or a counter: nothing holds him still. */
  hidden?: boolean;
  /** In a blow, gone in one coming, or with a shot out: a guard pressed now may arm a counter. */
  attacking?: boolean;
  /** In a counter, which of an exchange it is (1 the first); 0 in none. */
  counterDepth?: number;
  /** Which way he moved last frame, −1, 0 or 1: past him is the way he goes, not away from the attacker. */
  goes?: number;
  /** The screen's edge he met since the last blow, −1 left or 1 right, 0 none: off it, a vanish comes out between it and him and sends him across. */
  wall?: number;
  /** Falling, about to land (`landing`). */
  nearGround?: boolean;
  /** In a combo: blows have landed on him since he was last free. */
  inCombo?: boolean;
  /** In a throw, a seize or an ultimate: no combo break against him (`combat/burst.ts`). */
  stopsBreak?: boolean;
  /** Gone in a vanish or a counter, or out of one striking: a combo break beats it. */
  comingAtHim?: boolean;
  /** In the combo break: no vanish or counter of his holds this one still. */
  breaksCombo?: boolean;
}

export const NO_INPUT: WorldInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  attack: false,
  guard: false,
  smash: false,
  blast: false,
  strike: false,
  dash: false,
  charge: false,
  boost: false,
  holding: { attack: false, guard: false, smash: false, blast: false, strike: false, dash: false, charge: false, boost: false },
};

/**
 * What a landing blow asks of the body taking it.
 *
 * One object rather than three arguments because they are one thing — the blow —
 * and every rule added since has wanted to travel with the others: what reaction
 * it forces, whether it may lift a body that is already helpless, and how long
 * it holds them.
 */
export interface Blow {
  /** A later hit of a blow already landed (`rehit`): one blow to the combo's scaling, not another. */
  again?: boolean;
  /** The reaction the attacker's state names, if any; the defender's default otherwise. */
  reaction?: string;
  /** Whether it may lift or floor a body that is already helpless. */
  relaunch: boolean;
  /** The attacker's move (`StateMachine.move`): its later hits spend no more of the relaunch budget. */
  move?: object;
  /** Game frames the defender is held helpless for. */
  hitstun: number;
  /** Whether it sets the defender burning (`burns`). */
  burns?: boolean;
  /** The attacker's `launches`: a reaction's launch replaced, by its name. */
  launches?: Record<string, [number | null, number | null]>;
  /** The attacker's `pushes`: the shove his reaction takes in place of its own. */
  pushes?: number;
  /** The attacker's `opensChase`: the reaction it sends him into may be chased. */
  opensChase?: boolean;
  /** The attacker's `forces`: its reaction, whatever `ifHitAgain` he is in. */
  forces?: boolean;
  /** The attacker's flight, when his blow takes the defender along (`carries`): facing-relative, his gravity resolved. */
  carry?: { vx: number; vy: number; gravity: number };
}

/** One fighter's innards, for the debug readout only — see `Entity.debug`. */
export interface EntityDebug {
  state: string;
  x: number;
  y: number;
  rank: number;
  step: number;
  steps: number;
  framesLeft: number;
  hitConfirmed: boolean;
  freeze: number;
  /** Game frames of helplessness left — the defender's half of a combo. */
  stun: number;
  hp: number;
  vx: number;
  buffer: [button: string, framesLeft: number][];
  /** The ki meter, in points. */
  ki: number;
  /** The last few inputs as the engine saw them — see input/history.ts. */
  inputs: string;
  /** The cartridge's commands met this frame, by move. */
  commands: string[];
  /** On a frame a button goes down: the stick's last frames and the buttons (`input/padLine.ts`). */
  padPress: string | null;
  /** The next part a `queued` transition has kept, or null. */
  queued: string | null;
  combo: { hits: number; damage: number; lifts: number };
}

/** The button, not the key: nothing outside `input/layout.ts` knows which key is which. */
const ATTACK_LABELS = [
  ["attack", "A"],
  ["guard", "G"],
  ["smash", "S"],
  ["blast", "B"],
  ["strike", "K"],
  ["dash", "D"],
  ["charge", "C"],
  ["boost", "R"],
] as const satisfies readonly (readonly [keyof WorldInput, string])[];

/** Frames between copies of a retriggered sound when the state names no interval. */
const HUM_EVERY = 8;
/** Ki every fighter enters a fight with, of his meter's `attributes.ki` (owner, 2026-11-24). */
export const START_KI = 30;
/** Half the width of a finale's band, world px: the screen's 256 and more, whoever stands where. */
const BAND_REACH = 512;

const BOX_COLORS: Record<string, number> = {
  hit: 0xff3b3b,
  hurt: 0x4be04b,
  push: 0x4b9bff,
};

/** A held body's pairs of flashing palettes (`attributes.shock`, `attributes.candy`). */
type Flashing = "shock" | "candy";

export class Entity {
  /** World x of the anchor, in screen px. */
  x = 0;
  /** The ground line this entity stands on; set by the world. */
  groundY = 0;
  /** Current y of the anchor — equal to `groundY` unless airborne. */
  y = 0;
  /** +1 = facing right, −1 = facing left. */
  facing: 1 | -1 = 1;
  /**
   * Whether this body's blows arrive from the direction it **travels** rather
   * than from where it stands. Set on a projectile and on nothing else.
   *
   * A fist is attached to a body, so the side a punch came from is the side its
   * owner is on — which is exactly what turns a defender round on a crossup. A
   * bolt is born in front of its thrower and has usually flown past the
   * victim's anchor by the time it connects, so its position is the wrong
   * answer and its heading is the right one.
   */
  travels = false;

  /**
   * What share of the game's frames he plays: slowed while a shot grinds on a
   * move that meets shots (`match/projectiles.ts`) — the move's clock with
   * his speed, or a timed flight runs out short of its target.
   */
  slowedTo = 1;
  /** Frames owed at `slowedTo`: he plays one once it reaches a whole. */
  private slowClock = 0;

  /** A shot's strength, full and left: one worn by another it met lands for what is left (`match/shotsMeet.ts`); `own` where its file gives it, not its damage, so it meets though it hurts for nothing. */
  strength: { full: number; left: number; own?: boolean } = { full: 0, left: 0 };

  /** Vertical velocity in sprite px per frame, negative upward. */
  private vy = 0;
  /** Horizontal velocity while airborne, facing-relative (momentum). */
  private vx = 0;
  /** Off the ground and at what gravity, as the state's `air` timeline left it (`air.ts`). */
  private air: AirSetting = ON_GROUND;
  /** What is left of the shove the current state entered with — see `shove`. */
  private shove = 0;
  /** Frames the current state has moved for — what `velAt` is keyed by. */
  private stateFrames = 0;
  /** Latched on touching the ground; cleared when the state changes. */
  private landed = false;
  /** Stopped by the screen's edge or the world's, this state: `wall`. */
  private walled = false;
  /** Which edge he met since the last blow (`wall`): the wall trigger's own flag is gone with the state it ended. */
  private wallSide = 0;
  /** Frames the opponent stands still for this one's boost, for the fighters to hand him. */
  private foeFreeze = 0;
  /** What this frame asks of a stunned opponent's clock (`combat/stunHold.ts`) — taken once. */
  private foeStun: StunAsk = NO_ASK;
  /** What the opponent asked of this one's stun clock this frame. */
  private stunAsk: StunAsk = NO_ASK;
  /** The last count's ask held his clock: his stun has no end in sight (`stun:N`). */
  private stunHeld = false;
  /** Vanishes made in this combo (`chased:N`), none once the opponent is free again. */
  private chases = 0;
  /** Hidden by a state of his that `hidden`s him, not by a scene. */
  private vanished = false;
  /** The reaction he is in was sent by a blow that opens a chase (`opensChase`): until he leaves it. */
  private opened = false;
  /** Where he may stand, as the last frame gave it: the arena, where a vanish has room to come out (`combat/appearAt.ts`). */
  private bounds = { min: -Infinity, max: Infinity };
  /** Where he stood a frame ago, and which way he went from it (`Opponent.goes`). */
  private lastX = 0;
  goes = 0;
  /** What his vanishes left behind, thinning away (`fx/dissolve.ts`). */
  private ghosts: Afterimage[] = [];
  /** Frames left of his coming out of a vanish, built up from a lattice of pixels. */
  private appearing = 0;
  /** The opponent as this step saw him: where a vanish comes out. */
  private foe: Opponent | null = null;
  /** The charge being played fast (`entity/boost.ts`), or null. */
  private boost: Boost | null = null;
  /** The buttons held this frame, as the player holds them: what starts a boost. */
  private heldNow: WorldInput["holding"] = NO_INPUT.holding;
  /** A blow armed on entering a state, for `takeArmed`. */
  private armed = false;
  /** A state entered that sends this entity behind the opponent, for `takeBehind`. */
  private behind = false;
  /** The speed an `approach` set this state, sprite px a frame forward; null before it. */
  private approaching: number | null = null;
  /** A `rush` has set this entity down by the opponent this state. */
  private arrived = false;
  /** The opponent's state let this one's held script go on (`freed`), this state. */
  private freed = false;
  private readonly attackRest = new AttackRest();
  private readonly superFlash = new SuperFlash();
  /** What this entity's `finale` has done, this state: its ball landed, it ended. */
  private finaleSaid = { ballLanded: false, finaleDone: false };
  /** Its state's clock and animation stand still — while Saiyan Meteor's ball flies. */
  private clockHeld = false;
  /** A ball it has thrown, drawn where it is in the world rather than at its hands (`match/finale.ts`). */
  private thrownBall: { x: number; y: number; radius: number } | null = null;
  /** The finale's band along the floor at world `y`, kind 4 of `size`; null for none. */
  private floorBand: { y: number; size: number } | null = null;
  private bars: { x: number; y: number; w: number; h: number }[] = [];
  private pillarRun: { def: PillarDef; t: number } | null = null;
  /** What its state asked of the screen this frame (`StateDef.screen`), until the fighters take it. */
  private screenCues: ScreenCue[] = [];
  /** Effects the animation's steps put out, until the fighters take them. */
  /** Stays in a state, counted, and the state of this one. */
  private stints = 0;
  private stintOf = "";
  private readonly stepSpawns: { name: string; x: number; y: number; facing: 1 | -1; at: [number, number]; rides?: "state" }[] = [];
  /**
   * The steps that have put out their spawns since the animation started —
   * once per start, not per loop: a b0 fires on a counter the move's start
   * resets and a script's loop does not (field 0x6e). Idle's lightning.
   */
  private readonly spawnedSteps = new Set<number>();
  /** Counts animation starts, so a follower can tell this one from the next (`fx/follow.ts`). */
  private plays = 0;
  /** The speed the last fall hit the floor with — what a `rebound` goes back up at a share of. */
  private landedAt = 0;
  /** Blows taken in a row in reactions with `ifHitAgain` (the original's field `0x7b`). */
  private hitsAgain = 0;
  /**
   * Presses wait here for a few frames. Ticked below the freeze check, so a hit
   * pause cannot age a press out of existence — losing the input a player makes
   * *because* they saw the hit land is the one thing a buffer has to prevent.
   */
  private readonly buffer = new InputBuffer();
  /** The pad as the cartridge's command reader sees it, a frame an entry. */
  private readonly pad = new PadHistory();
  /** Forward or back tapped twice and held: the dash button without the button. */
  private readonly doubleTap = new DoubleTap();
  /** Whether this frame's double tap holds the dash — `holding.dash` beside the button's own. */
  private tapDashHeld = false;
  /** The commands met this frame: move → our button. */
  private met: ReadonlyMap<string, string> = new Map();
  /** Frames since it left the ground, 0 on it: which command tables it reads (`tablesFor`). */
  private airFrames = 0;
  /** Scaffolding: the same inputs again, kept only so a person can read them. */
  private readonly history = new InputHistory();
  /** The combo being done **to** this fighter — see src/combat/combo.ts. */
  readonly combo: Combo;

  readonly view = new Container();
  private readonly sprite = new Sprite();
  /** The floor's shadow, behind him and staying on the floor as he jumps. */
  private readonly shadow = new Sprite();
  private readonly boxG = new Graphics();
  /** The charging ball, added light over the fighter — see combat/ball.ts. */
  private readonly ballG = new Graphics();
  /** The beam's band: added light too, but drawn under the objects at either end of it (owner, 2026-11-01). */
  private readonly bandG = new Graphics();
  private sweep: { apex: [number, number]; x: number; half: number; floor: number } | null = null;
  private ballRadius = 0;
  /** `setPressed`. */
  private pressed = false;
  /** Where the ball was last held, so it shrinks in place once let go. */
  private ballAt: [number, number] = [0, 0];
  /** Where the head of the beam this entity threw has got to, world px — told by the bolts. */
  private beamHead: number | null = null;
  /** Frames the current state's band has been out — it thickens with them. */
  private bandFrames = 0;
  /** A band whose head is gone, thinning where it stood whatever state comes next. */
  private fading: { band: BandDef; frames: number; gone: number; head: number } | null = null;

  private sm: StateMachine | null;
  /** Set by `preview()`: play one animation and ignore the state machine. */
  private previewing = false;

  private anim: Anim | null = null;
  private animName = "";
  private stepIndex = 0;
  private remaining = 0;
  /** Latched once a non-looping animation reaches its end (drives `animEnd`). */
  private animEnded = false;
  /** The steps of this state's shove already taken: `shoveBeforePause`. */
  private shovedAhead = 0;
  /**
   * Whether this entity's current attack already landed. An attack's hit box is
   * active for several frames, but it may only connect once per entry into the
   * state — cleared whenever the state changes.
   */
  /** The attack being thrown: whether it may connect, and whether it has. */
  private readonly swing = new Swing();

  private readonly gravity: number;
  /** Sprite px his own jump rises: above it a chase sends the opponent down (`dips`). */
  private readonly jumpPeak: number;
  private readonly landCue: number;
  private readonly closeRange: Partial<Record<CloseButton, number>>;
  private readonly grabRange: number;
  /** Held by a thrower (`match/throw.ts`): an animation and nothing else, where he is put. */
  private held = false;
  private readonly hitLight = new HitLight();
  /** Entering a state without its sound: a throw that makes none (`GrabDef.launch.quiet`). */
  private quietEntry = false;
  private pauseDue = 0;
  private readonly pushWidth: number;
  /** Whether its animations carry `push` boxes (`pushBodies`). */
  private readonly authorsPush: boolean;
  private readonly hitstop: number;
  private readonly maxHealth: number;
  private readonly defence: number;
  private readonly maxKi: number;
  private readonly baseHitstun: number;
  /** What is left of this fighter, in health points. */
  private hp = 0;
  /** The ki meter. A separate pool from health — see combat.md. */
  private ki = 0;
  /** Set on entering a state that `fires`; taken by whoever owns projectiles. */
  private fired: StateDef["fires"] | null = null;
  /** The `groundFx` of the state just entered, or its `trail`'s beat, until the fighters take it. */
  private groundFx: string | null = null;
  /** The `shake` of the state just entered, until the fighters take it. */
  private shake: ShakeDef | null = null;
  /** 0..1, filled by a state that charges and spent by what it throws. */
  private charge = 0;
  /**
   * How much bigger than authored this entity is drawn — a charged bolt comes
   * out large. It multiplies the drawing and the boxes, which are placed
   * through the same number, and **nothing else**: `scale` remains the world's
   * px per sprite px, so a big bolt is not also a fast one.
   */
  size = 1;
  private freeScene: SeizeDef | null = null;
  /** The speeds a `savesFlight` kept. */
  private savedFlight: [number, number] = [0, 0];
  /** How many things this entity has thrown that are still in the world. */
  private thrown = 0;
  /**
   * A sound retriggered while a state lasts — the charge hum. Id plus frames
   * until the next copy; a fresh `play` each time, so the copies overlap, which
   * is what makes a repeat sound like a sustain rather than a stutter.
   */
  private hum = { id: "", left: 0 };
  /** Game frames left of a hit pause; while it lasts nothing about the entity moves. */
  private freezeFrames = 0;
  private heldStill = false;
  private heldToScript = false;
  /** Burning, and how far into the fire palettes — counted outside hitstop, as the original's is. */
  private burning = false;
  private heldFlipped = false;
  /** The state he is in flips him as he leaves it (`flipsOnLeaving`). */
  private flipsOnLeaving = false;
  private cameraKept = false;
  /** The drawing a scene holds him in, over his animation's (`showDrawing`). */
  private heldDrawing: string | null = null;
  /** A held body's flashing (`grab.shocks`, `seize.flashes`): its pair, and frames into it; null when it is not. */
  private flashing: { kind: Flashing; frame: number } | null = null;
  private burnFrame = 0;
  /** Frames into an object's life, for its palette run (`shimmer`). */
  private shimmerFrame = 0;
  private shownVariant: string | null = null;
  /** The palette the arena's light gives it, drawn whenever it is not burning; null is its own sheet's. */
  private lighting: string | null = null;
  /** Drawn in his second colours ($01:82F2) — player two facing himself, or as asked. */
  private altColours = false;
  /** A colour set of ours over them (`palettes.json`), or none. */
  private set: string | null = null;
  /**
   * Game frames left of being held helpless by the last blow. Ticked below the
   * freeze check, like the buffer: a hit pause freezes both fighters equally, so
   * letting it eat hitstun would quietly change frame advantage — the one thing
   * a symmetric pause must not do.
   */
  private stun = 0;
  /** Still reeling from a blow that hit him: what the opponent's `combo` trigger asks. */
  get stunned(): boolean {
    return this.stun > 0;
  }

  /** Flying off a blow a vanish may chase (`chaseable`). */
  get chaseable(): boolean {
    return !!this.sm?.def.chaseable || this.opened;
  }

  /** Frames he has flown off the blow a vanish may chase, none when not. */
  get flown(): number {
    return this.chaseable ? this.stateFrames : 0;
  }

  /** Blows have landed on him since he was last free. */
  get inCombo(): boolean {
    return this.combo.hits > 0;
  }
  private readonly fatigue = new Fatigue();
  /** Guard pressed as a blow comes, armed a few frames against it (`combat/counterWindow.ts`). */
  private readonly counterWindow = new CounterWindow();
  /** A hit taken on a full gauge spent him: he pants (`onTired`) once he is on his feet again, never mid-juggle. */
  private pantsOnFeet = false;
  /** His blow in this state met a counter (`markCountered`). */
  private countered = false;
  /** Which counter of an exchange his last was (`counterDepth`). */
  private counterNo = 0;
  /** His counter dimmed the screen: lifted as soon as he is out of the gone part, however he leaves it. */
  private dimmedByCounter = false;
  /** RB with Ki, waiting out a hit pause till he may burst (`combat/burst.ts`). */
  private readonly burstAsk = new BurstAsk();
  /** The combo break's look: its curl and its blast (`fx/shockView.ts`). */
  private readonly breakLook = new ShockView();
  /** His aura, in the style his state names (`StateDef.aura`). */
  private readonly aura = new AuraView();
  /** A second aura his state names (`StateDef.auraAlso`), between the first and him. */
  private readonly auraAlso = new AuraView();
  /** The combo break's blast fitted round the drawing he entered its state in (`blastNow`); none till asked. */
  private blastFit: BlastCircle | null = null;
  /** His combo break began this frame, for the match to draw a vanish out into it (`takeBurstBegan`). */
  private burstBegan = false;

  constructor(
    private def: EntityDef,
    private readonly scale: number,
    private readonly audio: SoundPlayer | null = null,
    /** The game's `comboLimits` (`match/rules.ts`): only a fighter in a fight is told it. */
    comboLimits = true,
  ) {
    this.gravity = def.attributes.gravity;
    // a growing aura's pictures, worked out ahead while the game idles
    this.aura.warm(def);
    this.jumpPeak = jumpPeak(def.states?.states.jump_up?.air?.[0]?.[1].vy ?? 0, this.gravity);
    this.landCue = def.attributes.landCue;
    this.closeRange = def.attributes.closeRange;
    this.grabRange = def.attributes.grabRange;
    this.pushWidth = def.attributes.pushWidth;
    this.authorsPush = Object.values(def.animations).some((a) => a.steps.some((st) => st.boxes?.some((b) => b.type === "push")));
    this.hitstop = def.attributes.hitstop;
    this.maxHealth = def.attributes.health;
    this.defence = def.attributes.defence;
    this.combo = new Combo(comboLimits);
    this.maxKi = def.attributes.ki;
    this.baseHitstun = def.attributes.hitstun;
    this.hp = this.maxHealth;
    this.ki = Math.min(START_KI, this.maxKi);
    this.sprite.scale.set(scale);
    this.ballG.blendMode = "add";
    this.bandG.blendMode = "add";
    // the combo break's ball behind him: it does not cover him (owner, 2026-12-06)
    this.view.addChild(this.shadow, this.breakLook.view, this.aura.sprite, this.auraAlso.sprite, this.sprite, this.aura.over, this.aura.flash, this.aura.shine, this.bandG, this.ballG, this.boxG);
    this.sm = def.states ? new StateMachine(withHitTypes(def.states), def.animations) : null;
    if (this.sm) this.setAnim(this.sm.def.anim);
    else this.setAnim(Object.keys(def.animations)[0] ?? "");
  }

  /** The state by name — "held" while a throw holds him, which his own machine knows nothing of. */
  get state(): string {
    if (this.held) return "held";
    return this.sm?.current ?? this.animName;
  }

  /** Off the ground — a jump arcs over the opponent instead of being blocked. */
  get airborne(): boolean {
    return !!this.sm?.def.airborne || this.air.aloft;
  }

  /** Which buttons would pick their close version with the opponent at `opponentX`. */
  private closeTo(opponentX: number | null): Partial<Record<CloseButton, boolean>> {
    if (opponentX === null) return {};
    const gap = Math.abs(opponentX - this.x) / this.scale;
    const close: Partial<Record<CloseButton, boolean>> = {};
    for (const [button, range] of Object.entries(this.closeRange) as [CloseButton, number][]) {
      close[button] = gap < range;
    }
    return close;
  }

  /** Falling, and within `landCue` of the ground: the last stretch before touchdown. */
  get nearGround(): boolean {
    return this.airborne && this.vy > 0 && this.groundY - this.y <= this.landCue * this.scale;
  }

  /**
   * Whether this entity takes part in push collision.
   *
   * Standing on the ground, always. In the air only on the way down, once
   * `nearGround` — the same threshold that cues the landing pose. High up, two
   * bodies overlap freely, which is what makes jumping over someone possible;
   * near the floor they behave like the grounded bodies they are about to be.
   * Without that second half a fighter drops *through* the opponent and lands
   * on the far side, and the push that returns on touchdown arrives as a snap.
   */
  get solid(): boolean {
    return !this.held && (!this.airborne || this.nearGround);
  }

  /** Half the body's width in world px, for push collision. */
  get pushHalf(): number {
    return (this.pushWidth / 2) * this.scale;
  }

  /**
   * The body and head this entity pushes with, in the world, from the current
   * step's `push` boxes, none while held — or null for an entity whose
   * animations author none, which pushes with `pushHalf` while `solid` instead.
   */
  get pushBodies(): WorldRect[] | null {
    if (!this.authorsPush) return null;
    if (this.held) return [];
    return this.boxes("push").map((b) => boxToWorld(b, this.placement));
  }

  /**
   * Everything the debug readout shows, in one place.
   *
   * Deliberately one getter rather than making six private fields public: this
   * exists for `src/ui/debug.ts` and nothing else, and it can be deleted in a
   * single edit when it stops earning its keep. Nothing in the game may read
   * it — if a rule needs one of these numbers, that number gets its own name.
   */
  get debug(): EntityDebug {
    return {
      state: this.state,
      x: this.x,
      y: this.y,
      rank: this.sm?.def.rank ?? 0,
      step: this.stepIndex,
      steps: this.anim?.steps.length ?? 0,
      framesLeft: this.remaining,
      hitConfirmed: this.swing.spent,
      freeze: this.freezeFrames,
      stun: this.stun,
      hp: this.hp,
      vx: this.vx,
      buffer: this.buffer.live(),
      ki: this.ki,
      inputs: this.history.line,
      commands: [...this.met.keys()],
      padPress: this.padPress(),
      queued: this.sm?.queuedTo ?? null,
      combo: { hits: this.combo.hits, damage: this.combo.damage, lifts: this.combo.lifts },
    };
  }

  /** Where this entity is, for placing authored boxes in the world. */
  get placement(): Placement {
    return { x: this.x, y: this.y, facing: this.facing, scale: this.scale * this.size };
  }

  /** Boxes of one type active on the current animation step. */
  boxes(type: Box["type"]): Box[] {
    const blast = this.sm?.def.blast;
    const c = this.blastNow;
    if (type === "hit" && blast && c && this.stateFrames >= blast.from && this.stateFrames <= blast.to) {
      return [{ type, x: c.dx - c.reach, y: c.dy - c.reach, w: 2 * c.reach, h: 2 * c.reach }];
    }
    // a body drawn in a pose with no boxes of its own, a flight's, stands in another's (`boxesOf`)
    const body = this.sm?.def.boxesOf;
    const from = body && type !== "hit" ? this.def.animations[body]?.steps[0] : this.currentStep();
    return (from?.boxes ?? []).filter((b) => b.type === type);
  }

  /** True while this entity's current attack can still land. */
  get canHit(): boolean {
    return this.swing.canHit;
  }

  /**
   * Whether blows pass straight through this entity right now — the floor, and
   * getting up off it. Rank already stops a blow interrupting a knockdown; this
   * is what stops it costing health while the victim can neither block nor move.
   */
  /** What the corner rule reads of this body (`combat/corner.ts`). */
  get shoved(): Shoved {
    return { x: this.x, facing: this.facing, shove: this.shove, move: moveOf(this.animation), health: this.hp };
  }

  /**
   * A blow's first step of shove, taken before its pause: the original's reel runs
   * one frame first (recordings: 320 → 323 under the pause). It counts toward `shoveFor`.
   */
  shoveBeforePause(): void {
    if (this.shove === 0) return;
    this.x += this.facing * this.shove * this.scale;
    this.shovedAhead = 1;
  }

  /** Its shove handed to the other at the screen's edge, or one taken from him ($0D:C8F0). */
  setShove(shove: number): void {
    this.shove = shove;
  }

  /** A finale of the state's own (`finales.ts`). */
  get finale(): FinaleDef | undefined {
    return this.sm?.def.finale;
  }

  /** The `throwsFoe` of the state it is in. */
  get throwsFoe(): StateDef["throwsFoe"] {
    return this.sm?.def.throwsFoe;
  }

  /** Its finale's news, for `ballLanded` / `finaleDone`, until its next state. */
  finaleSays(what: "ballLanded" | "finaleDone"): void {
    this.finaleSaid[what] = true;
  }

  /** On the frame its state's `frees` names: the opponent's held script goes on. */
  get freesNow(): boolean {
    const frees = this.sm?.def.frees;
    return frees !== undefined && this.stateFrames === frees;
  }

  /** The opponent let this one's held script go on: `freed`, until its next state. */
  free(): void {
    this.freed = true;
  }

  /** Bodies pass through each other while this one is in it (`pushless`). */
  get pushless(): boolean {
    return !!this.sm?.def.pushless;
  }

  get invulnerable(): boolean {
    return this.held || !!this.sm?.def.invulnerable || this.outOfReachAt(this.y);
  }

  /**
   * Out of reach now or once he has fallen on for the frames between an RB
   * and the vanish's hold taking him — a frame each for the press, the
   * coming out and the freeze to reach him (`Opponent.outOfReachSoon`).
   */
  get outOfReachSoon(): boolean {
    return this.invulnerable || this.outOfReachAt(this.y + HOLD_LAG * Math.max(0, this.vy) * this.scale);
  }

  private outOfReachAt(y: number): boolean {
    return outOfReach(moveOf(this.animation), Number(this.animation.split("_")[1] ?? 1), (this.groundY - y) / this.scale);
  }

  /**
   * Whether a throw may take hold of this entity: standing on the ground,
   * in no reaction and no throw — the original's grab conditions ($0D:F650),
   * as far as this engine has the same things.
   */
  get throwable(): boolean {
    return !this.held && !this.airborne && !this.invulnerable && !this.sm?.def.rank && !this.sm?.def.grab;
  }

  /** The throw the state just entered makes, if it is one. */
  get grab(): GrabDef | undefined {
    return this.sm?.def.grab;
  }

  /** Its speed this frame, world sprite px, shove apart: what `pressedSpeed` averages. */
  get groundVx(): number {
    if (!this.sm) return 0;
    // knocked into the air, its speed is the shove's: the original's vx stays 0 (`1b`, recorded)
    if (this.sm.def.launch) return 0;
    if (this.airborne) return this.facing * this.vx;
    if (stoppedByContact(this.sm.def, this.swing.spent, this.stateFrames)) return 0;
    return this.facing * (this.approaching ?? groundSpeed(this.sm.def, this.stateFrames));
  }

  /** `setPressed`'s. */
  get isPressed(): boolean {
    return this.pressed;
  }

  /** Whether its body touched the other's last frame (field `0x97` bit 7, `$2A:8AFB`). */
  setPressed(pressed: boolean): void {
    this.pressed = pressed;
  }

  /** Its ball's radius now, in sprite px: 0 with none. */
  get ballNow(): number {
    return this.ballRadius;
  }

  /** Draw a ball it has thrown at (`x`, `y`) in the world, sprite-px `radius`; null for none. */
  showThrownBall(ball: { x: number; y: number; radius: number } | null): void {
    this.thrownBall = ball;
  }

  /** Draw a finale's band along the floor at world `y` ($0F:F1BC); null for none. */
  /** Draw a wedge of light from `apex` to the floor at `x`, `half` sprite px either side; null for none (`FinaleDef.sweep`). */
  showSweep(sweep: { apex: [number, number]; x: number; half: number; floor: number } | null): void {
    this.sweep = sweep;
  }

  /** Draw a scene's bars of light, world px (`match/sceneLight.ts`); none for none. */
  /**
   * Out of his move by force — hit, or held — what it drew on him goes with
   * it at once: the charging ball and the pillar would otherwise ride along
   * on him, held, where nothing of his runs to shrink them (owner,
   * 2026-12-06). His objects that end with his move go too (`match/projectiles.ts`).
   */
  private dropMoveLight(): void {
    this.ballRadius = 0;
    this.pillarRun = null;
  }

  /** The state's light on the floor (`combat/pillar.ts`), kept on him, gone when it says. */
  private drawPillar(): void {
    if (!this.pillarRun) return;
    const shape = pillarAt(this.pillarRun.def, this.pillarRun.t);
    if (!shape) {
      this.pillarRun = null;
      return;
    }
    const k = this.scale;
    const x = this.x + this.facing * this.pillarRun.def.ahead * k;
    if (shape.half > 0) this.ballG.rect(x - shape.half * k, this.groundY - shape.height * k, 2 * shape.half * k, shape.height * k).fill(BALL_COLOUR);
  }

  showBars(bars: { x: number; y: number; w: number; h: number }[]): void {
    this.bars = bars;
  }

  showFloorBand(band: { y: number; size: number } | null): void {
    this.floorBand = band;
  }

  /**
   * Its balls — charging, thrown, exploding — as added light in world
   * coordinates, for whoever owns the world to keep over everything else:
   * the original adds it to sprites and stage alike ($2A:A29A), so the hair
   * beside Saiyan Meteor's ball does not cover it. A beam's band stays under
   * the base and head it runs between (owner, 2026-11-01).
   */
  get addedLight(): Graphics {
    return this.ballG;
  }

  /** The frame shown now, by id — the drawing's number for the cartridge's fighters. */
  get frameId(): string | undefined {
    return this.currentStep()?.frame;
  }

  /** Show the step of its animation that shows frame `id`, and stay there — an effect a follower sets (`fx/follow.ts`). */
  showFrame(id: string): void {
    const i = this.anim?.steps.findIndex((s) => s.frame === id) ?? -1;
    if (i < 0 || i === this.stepIndex) return;
    this.stepIndex = i;
    this.applyFrame();
  }

  /** Hold its state's clock and animation still, or let them run (`match/seize.ts`). */
  holdClock(on: boolean): void {
    this.clockHeld = on;
  }

  /**
   * Move its state's clock and animation on to `frame`, the next one shown —
   * as a handler sets its move's frame ($20:8E4B: 454 once the ball lands).
   * What the skipped steps would have played does not play.
   */
  jumpTo(frame: number): void {
    this.stateFrames = frame;
    this.sm?.setFrame(frame);
    const steps = this.anim?.steps ?? [];
    let left = frame;
    let i = 0;
    while (i < steps.length - 1 && left >= steps[i].dur) left -= steps[i++].dur;
    this.stepIndex = i;
    this.remaining = Math.max(1, (steps[i]?.dur ?? 1) - left);
    this.animEnded = false;
    // landing on a step's first frame is that step beginning: Mightiness Bomber's release has its sound on one
    if (left === 0) this.stepBegins();
    else this.applyFrame();
  }


  /** A bolt that stays on whoever put it out (`rides`). */
  get rides(): boolean {
    return !!this.sm?.def.rides;
  }

  /** A bolt gone when whoever put it out leaves its move (`endsWithMove`). */
  get endsWithMove(): true | string[] | undefined {
    return this.sm?.def.endsWithMove;
  }

  /** A bolt whose ground is this far above its thrower's floor, and bursts on it (`burstsAbove`). */
  get burstsAbove(): number | undefined {
    return this.sm?.def.burstsAbove;
  }

  get burstsBelow(): number | undefined {
    return this.sm?.def.burstsBelow;
  }

  get sharesBlow(): boolean {
    return !!this.sm?.def.sharesBlow;
  }

  get keptOnScreen(): boolean {
    return !!this.sm?.def.keptOnScreen;
  }

  /** Whether this body has come down since its state began. */
  get hasLanded(): boolean {
    return this.landed;
  }

  /** The bolts it is rewritten as on reaching its floor. */
  get landsAs(): readonly string[] {
    return this.sm?.def.landsAs ?? [];
  }

  /** What a bolt leaves on its floor, where it is not its blow's. */
  get onFloor(): { burst?: string; sound?: string } {
    return { burst: this.sm?.def.floorBurst, sound: this.sm?.def.floorSound };
  }

  /** A bolt whose ground is its thrower's floor (`fallsToFloor`). */
  get fallsToFloor(): boolean {
    return !!this.sm?.def.fallsToFloor;
  }

  /** A bolt that bursts as its `lasts` runs out (`burstsAtEnd`). */
  get burstsAtEnd(): boolean {
    return !!this.sm?.def.burstsAtEnd;
  }

  /** A bolt a hit pause does not hold (`throughPause`). */
  get throughPause(): boolean {
    return !!this.sm?.def.throughPause;
  }

  /** What this state turns a blow into, if it waits for one (`parry`). */
  get parry() {
    return this.sm?.def.parry;
  }

  /** A bolt that plays on where it hits (`outlivesHit`). */
  get outlivesHit(): boolean {
    return !!this.sm?.def.outlivesHit;
  }

  /** A bolt whose state's `lasts` has run out. */
  get expired(): boolean {
    const lasts = this.sm?.def.lasts;
    return lasts !== undefined && this.stateFrames >= lasts;
  }

  /** The scene the current state plays on the opponent, if it is one. */
  get seize(): SeizeDef | undefined {
    const def = this.sm?.def;
    return def?.sceneOf ? this.def.states?.states[def.sceneOf]?.seize : def?.seize;
  }

  /** Screen px per sprite px. */
  get scaleOf(): number {
    return this.scale;
  }

  /** The y of the floor under it. */
  get floor(): number {
    return this.groundY;
  }

  /** What its own falls add to vy each frame, sprite px. */
  get ownGravity(): number {
    return this.gravity;
  }

  /** Frames since the current state began. */
  get stateFrame(): number {
    return this.stateFrames;
  }

  /** The entity's name: whose `m30_<name>_<move>` a held opponent plays. */
  get name(): string {
    return this.def.name;
  }

  /** The animation playing, by name. */
  get animation(): string {
    return this.animName;
  }

  /** His step in the whole script of the move playing, across its parts (`fx/follow.ts`). */
  get moveStep(): number {
    return moveStep(this.animName, this.stepIndex, (a) => this.def.animations[a]?.steps.length);
  }

  /** Which start of an animation this is — a new one, or the same one again, counts up. */
  get animationPlay(): number {
    return this.plays;
  }

  /** Which stay in a state this is — another state counts up, the same one entered again does not (`fx/follow.ts`, `"state"`). */
  get stateStint(): number {
    return this.stints;
  }

  /**
   * Be held: play `anim` if this entity has it, else keep the pose, and do
   * nothing else until let go — no input, no physics, no blows, no push.
   */
  hold(anim: string): void {
    this.dropMoveLight();
    this.held = true;
    this.previewing = true;
    this.heldStill = false;
    this.heldToScript = false;
    if (this.def.animations[anim]) this.setAnim(anim, true);
  }

  /** Upside down while held, from where he is held: `grab.flipsAt`. */
  flipHeld(on: boolean): void {
    this.heldFlipped = on;
  }

  /** The camera stays until he lands: `grab.launch.stillCamera`. */
  keepCamera(): void {
    this.cameraKept = true;
  }

  /** Whether the camera may not follow vertically for him (field 0x27 bit 0). */
  get holdsCamera(): boolean {
    if (this.cameraKept && !this.held && !this.airborne) this.cameraKept = false;
    return this.cameraKept || !!this.sm?.def.stillCamera;
  }

  /** Held in one drawing named by the mover's table, whatever he was doing ($20:E2E0). */
  showDrawing(drawing: string | undefined): void {
    if (drawing === undefined) return;
    this.heldDrawing = drawing;
    this.applyFrame();
  }

  /** Stay on the drawing he shows while held, as a script's hold does. */
  holdStill(): void {
    this.heldStill = true;
  }

  /**
   * Stop where his script holds. Each fighter's is at its own frame (his `50` at
   * 260 or 262, his `51` at 28, 32 or 34), and past it a script may run into the next.
   */
  holdToScript(): void {
    this.heldToScript = true;
  }

  /**
   * Be let go into a state — his first one when none is named, as a throw
   * cut short leaves him — at a speed set after it is entered: x
   * facing-relative, as a state's `launch`.
   */
  release(state = this.def.states?.initial ?? "", vel?: [number, number], quiet = false): void {
    this.held = false;
    this.heldDrawing = null;
    this.heldFlipped = false;
    this.previewing = false;
    this.quietEntry = quiet;
    this.forceState(state);
    this.quietEntry = false;
    if (vel) [this.vx, this.vy] = vel;
  }

  get isHeld(): boolean {
    return this.held;
  }

  /**
   * Play `states` from now on — and `animations`, a rush's tempo tried — where
   * he stands and with what health and ki he has: a rush tried from the debug
   * panel, without building the scene again. He starts over in his first
   * state: the one he is in may not be in them.
   */
  playStates(states: StatesFile, animations = this.def.animations): void {
    this.def = { ...this.def, states, animations };
    this.sm = new StateMachine(withHitTypes(states), animations);
    this.release();
  }

  /** Frames the opponent stands still for this one's boost — taken once. */
  /** What this frame asks of the opponent's stun — taken once (`Fighters`). */
  takeFoeStun(): StunAsk {
    const ask = this.foeStun;
    this.foeStun = NO_ASK;
    return ask;
  }

  /** The opponent's ask of this one's stun clock, for its next count. */
  askStun(ask: StunAsk): void {
    this.stunAsk = ask;
  }

  /**
   * A special paid in ki — begun by forward or back + Ki (`startedBySideKi`),
   * not the ultimate's down + Ki (owner, 2026-11-30) — off a blow while he
   * reels holds him on a share of its start-up (`combat/superFlash.ts`).
   */
  private flashOn(def: StateDef): void {
    if (this.superFlash.on) this.superFlash.enter(def);
    else if (this.sm?.startedBySideKi && (def.cost ?? 0) > 0 && this.foe?.stunned) {
      this.superFlash.begin();
      this.superFlash.enter(def);
    }
  }

  /** The share of a special's start-up out of a combo he holds the opponent on, per cent — the balance tab's. */
  flashHold = FLASH_HOLD;

  takeFoeFreeze(): number {
    const frames = this.foeFreeze;
    this.foeFreeze = 0;
    return frames;
  }

  /** Stopped at the screen's edge on `side` (−1 left, 1 right) by the camera (`Fighters.keepInView`): the `wall` trigger. */
  hitWall(side: number): void {
    this.walled = true;
    this.wallSide = side;
  }

  /** The edge he met since the last blow landed on him, while he is in the air: `Opponent.wall`. */
  get wall(): number {
    return this.wallSide;
  }

  /** The effect put on the floor under this entity this frame, in world px — taken once. */
  takeGroundFx(): { name: string; x: number; y: number } | null {
    const name = this.groundFx;
    this.groundFx = null;
    return name ? { name, x: this.x, y: this.groundY } : null;
  }

  /**
   * Whether a blow was armed since the last ask — a state with a blow
   * entered, which is how our parts re-arm one (ADR 0017). Taken once.
   */
  takeArmed(): boolean {
    const armed = this.armed;
    this.armed = false;
    return armed;
  }

  /** Whether a state just entered sends this entity behind the opponent (`behind`). Taken once. */
  takeBehind(): boolean {
    const behind = this.behind;
    this.behind = false;
    return behind;
  }

  /** The backdrop's shake a state just entered asked for — taken once. */
  takeShake(): ShakeDef | null {
    const shake = this.shake;
    this.shake = null;
    return shake;
  }

  /**
   * The projectile this entity just launched, in world px, or null — and taking
   * it clears it, so one entry into a state fires one bolt however many frames
   * it lasts.
   */
  takeFired(): {
    spawn: string;
    state?: string;
    x: number;
    y: number;
    facing: 1 | -1;
    size: number;
    with: { spawn: string; x: number; y: number; around?: [number, number] }[];
    also: { x: number; y: number; spawn: string; state?: string }[];
    /** Whether the thrower draws its band to this one — the state has a `band`. */
    beam: boolean;
  } | null {
    const fires = this.fired;
    if (!fires) return null;
    this.fired = null;
    // put out the frame the move's own bolt landed, after it: not thrown
    if (this.shotLanded) return null;
    this.thrown++;
    const [small, large] = fires.size ?? [1, 1];
    const size = small + (large - small) * this.charge;
    this.charge = 0;
    const placed = (at: [number, number]) => ({ x: this.x + this.facing * at[0] * this.scale, y: this.y + at[1] * this.scale });
    return {
      spawn: fires.spawn,
      state: fires.state,
      ...placed(fires.atBy?.[this.sm?.commandPress ?? ""] ?? fires.at),
      facing: this.facing,
      size,
      with: (fires.with ?? []).map((w) => ({ spawn: w.spawn, ...placed(w.at ?? fires.at), around: w.around })),
      also: alsoFired(fires, placed),
      beam: this.sm?.def.band !== undefined,
    };
  }

  /** Fill health and ki — the debug key, and nothing in a fight does this. */
  refill(): void {
    this.refillHealth();
    this.ki = this.maxKi;
  }

  /** Fill health alone — the debug scene's, an emptied bar with the KO switch off. */
  refillHealth(): void {
    this.hp = this.maxHealth;
  }

  /** Where the head of what this entity threw has flown to; null once it is gone. */
  beamReaches(x: number | null): void {
    const band = this.sm?.def.band;
    if (x === null && band && this.beamHead !== null) {
      this.fading = { band, frames: this.bandFrames, gone: 0, head: this.beamHead };
    }
    if (x !== null) this.fading = null;
    this.beamHead = x;
  }

  /** A shot of his has opened the scene `name`: a state of his, or one that leaves him be (`SeizeDef.free`). */
  opensScene(name: string): void {
    const scene = this.def.states?.states[name]?.seize;
    if (scene?.free) this.freeScene = scene;
    else this.forceState(name);
  }

  /** The free scene a shot opened, once. */
  takeFreeScene(): SeizeDef | null {
    const scene = this.freeScene;
    this.freeScene = null;
    return scene;
  }

  /** One more thing of his in the world, put out by a bolt of his rather than by him (`landsAs`). */
  spawnAdded(): void {
    this.thrown++;
  }

  /**
   * A bolt that lives through his move alone has landed (`match/projectiles.ts`):
   * the move's own shot is not thrown after it — Mr. Buu's ball forming at his
   * hands strikes, and no second ball follows (owner, 2026-12-05).
   */
  landedShot(): void {
    this.shotLanded = true;
  }
  private shotLanded = false;

  /** One of the things this entity threw has left the world. */
  spawnEnded(): void {
    this.thrown = Math.max(0, this.thrown - 1);
  }

  /** Record that the current attack connected; it cannot land again. */
  /** This attack was paid for in ki (`paid`): its damage keeps a floor of its own. */
  get attackPaid(): boolean {
    return !!this.sm?.def.paid;
  }

  /** This attack has already landed this swing: a hit now is one more of the same blow. */
  get swingLanded(): boolean {
    return this.swing.spent && !this.swing.blocked;
  }

  markHit(): void {
    this.swing.hit(this.sm?.def.rehit);
  }

  /** His blow landed on an open body: a rush blow pays him its share of a whole rush's ki (`KI_PER_RUSH`), by its damage. */
  landedOpen(): void {
    // the combo break's blast too, as Burst Limit's pays as a blow
    if (this.sm && (isRushBlow(this.sm.current) || this.sm.def.comboBreak)) this.ki = Math.min(this.maxKi, this.ki + rushKi(this.attackDamage, this.kiPerRush));
  }

  /** A hitstop to begin on arriving in the next state (`catches`), that state's first frame still played. */
  pauseInNextState(frames: number): void {
    this.pauseDue = frames;
  }

  /** A blow of this state landed at world x, y: what it lights, if it does. */
  lightHit(x: number, y: number): void {
    const kind = this.sm?.def.hitLight;
    if (kind) this.hitLight.land(kind, x, y, this.sm?.def.hitLightSize);
  }

  /** Burning from now until it lands, as a blow's `burns` sets it: a scene's own let-go (`SeizeDef.release`). */
  setBurning(): void {
    if (this.def.attributes.burn.length > 0) this.burning = true;
  }

  /** Flash in the opponent's two palettes, or stop: Shocking Stunner's hold ($20:E552). */
  shock(on: boolean): void {
    this.flash(on ? "shock" : null);
  }

  /** A frame more of flashing in one of his pairs of palettes, or stop: called each frame it lasts. */
  flash(kind: Flashing | null): void {
    this.flashing = kind ? { kind, frame: this.flashing?.kind === kind ? this.flashing.frame + 1 : 0 } : null;
    this.showVariant();
  }

  /** Record that the blow it just landed was blocked: the `blocked` trigger. */
  markBlocked(): void {
    this.swing.block();
  }

  /** His blow met a counter: it holds the opponent no longer, who now holds him. */
  markCountered(): void {
    this.countered = true;
    this.swing.countered();
  }

  /** The last 30 frames of the stick, if a button went down this frame — why a command was missed. */
  private padPress(): string | null {
    const pressed = this.pad.at(0).pressed;
    return pressed ? `${stickLine(this.pad, 30)} + ${pressedNames(pressed).join(" + ")}` : null;
  }

  /** The reaction this entity's current attack asks of whoever it hits. */
  get attackReaction(): string | undefined {
    return this.sm?.def.onHit;
  }

  /** Whether this entity's current attack may lift a body that is already helpless. */
  get attackRelaunch(): boolean {
    return !!this.sm?.def.relaunch;
  }

  /** The move the current attack is part of, one to the relaunch budget however many hits it lands. */
  get attackMove(): object | undefined {
    return this.sm?.move;
  }

  /** The shove the current attack's reaction takes in place of its own (`pushes`). */
  get attackPushes(): number | undefined {
    return this.sm?.def.pushes;
  }

  /** Whether the current attack opens a vanish's chase where it lands (`opensChase`). */
  get attackOpensChase(): boolean {
    return !!this.sm?.def.opensChase;
  }

  /** Whether the current attack's reaction is taken whatever he is in (`forces`). */
  get attackForces(): boolean {
    return !!this.sm?.def.forces;
  }

  /** The flight the current attack takes the defender along on (`carries`), or undefined. */
  get attackCarry(): { vx: number; vy: number; gravity: number } | undefined {
    if (!this.sm?.def.carries) return undefined;
    return { vx: this.vx, vy: this.vy, gravity: this.air.gravity === "own" ? this.gravity : this.air.gravity };
  }

  /** The current attack goes through a guard (`breaksGuard`). */
  get attackBreaksGuard(): boolean {
    return !!this.sm?.def.breaksGuard;
  }

  /** Frames to freeze both fighters for when this entity's attack connects. */
  /** This attack's hit is a hold's to pause, not the blow's (`catches`). */
  get attackCatches(): boolean {
    return !!this.sm?.def.catches;
  }

  get attackHitstop(): number {
    return Math.round((this.sm?.def.hitstop ?? this.hitstop) * this.hitstopScale);
  }

  /**
   * How long his blows pause the game against what their types say — the
   * debug panel's hitstop, tried before the table (`data/hit-types.json`) is
   * changed. A bolt he throws takes his.
   */
  hitstopScale = 1;
  /** Ki he gains a second by himself, never past his meter — the balance tab's. */
  kiRegen = KI_REGEN;
  /** Ki a rush blow of his that lands pays him — the balance tab's. */
  kiPerRush = KI_PER_RUSH;

  /** Frames of white screen this entity's current attack asks for when it lands. */
  get attackFlash(): number {
    return this.sm?.def.hitFlash ?? 0;
  }

  /** The backdrop's shake this entity's current attack asks for when it lands. */
  get attackShake(): ShakeDef | undefined {
    return this.sm?.def.hitShake;
  }

  /** Which way this entity's current attack sends whoever it lands on, if anywhere. */
  get attackSends(): Way | undefined {
    return this.sm?.def.sends;
  }

  /** The launches this entity's current attack gives the reactions it sends into. */
  get attackLaunches(): Record<string, [number | null, number | null]> | undefined {
    const def = this.sm?.def;
    const above = this.foe?.y === undefined ? 0 : (this.groundY - this.foe.y) / this.scale;
    return chaseLaunch(def?.launches, { quickens: def?.quickens, sinks: def?.sinksAbove }, this.chases, above, this.jumpPeak);
  }

  /** Whether this entity's current attack sets whoever it hits burning. */
  get attackBurns(): boolean {
    return !!this.sm?.def.burns;
  }

  /** Frames this entity's current attack holds whoever it hits. */
  get attackHitstun(): number {
    return this.sm?.def.hitstun ?? this.baseHitstun;
  }

  /**
   * Is this fighter blocking *right now*? Only in a state marked `guarding` —
   * the stance the guard button holds, and the blockstun it leads to — and
   * never in the air: a fighter who can block a jump-in for free has removed
   * the point of jumping in.
   */
  get guarding(): boolean {
    return blockOf(this.sm?.def, this.def.states, this.ki, this.airborne) !== null;
  }

  /** Sound this entity's current attack makes on landing, and on being blocked. */
  get attackSounds(): { hit?: string; block?: string } {
    return { hit: this.sm?.def.hitSound, block: this.sm?.def.blockSound };
  }

  /** Health this entity's current attack takes off. */
  get attackDamage(): number {
    return wornDamage(this.sm?.def.damage ?? 0, this.strength.left, this.strength.full);
  }

  /**
   * One more hit taken. The gauge full already, this is the hit that spends
   * him (Burst Limit's way, owner 2026-11-28): it empties, the hit's reaction
   * plays out — a juggle, a fall, getting up — and he pants once he is on his
   * feet (`pantsOnFeet`).
   */
  tire(taken: number): void {
    const tired = this.def.states?.onTired;
    // from the hit that spent him to the end of his panting nothing counts: he pants from empty
    if (!tired || this.pantsOnFeet || this.sm?.current === tired) return;
    if (!this.fatigue.full) return this.fatigue.hit(taken);
    this.fatigue.reset();
    this.pantsOnFeet = true;
  }

  /**
   * Play a sound on this entity's side of the fight — for what happens to
   * it, like the noise of a blow it takes, which the original plays as the
   * defender's ($0D:D1B7, shifted by the defender's side).
   */
  sound(id: string | undefined): void {
    this.audio?.play(id);
  }

  /** What this entity plays through, for what it throws to play through too. */
  get sounds(): SoundPlayer | null {
    return this.audio;
  }

  /** Start from this much health, never past the full amount — a debug setting. */
  setHealth(hp: number): void {
    this.hp = Math.min(this.maxHealth, hp);
  }

  /** Ki to start from, the debug panel's: above his meter, full. */
  setKi(ki: number): void {
    this.ki = Math.min(this.maxKi, Math.max(0, ki));
  }

  /** How much health is left, in the original's units — what the HUD's number shows. */
  get health(): number {
    return this.hp;
  }

  /** How much of this fighter is left, 0..1 — what a health bar draws. */
  get healthFraction(): number {
    return this.maxHealth > 0 ? this.hp / this.maxHealth : 0;
  }

  /**
   * A blow about to land meets a counter armed and paid for: he is gone into it
   * and the blow is not taken. Its fatigue may fill the gauge: it stays full,
   * and only the next hit taken spends him (`tire`).
   */
  /** Flying a dash that clashes with another (`clashes`). */
  get clashes(): boolean {
    return !!this.sm?.def.clashes;
  }

  counters(): boolean {
    const to = this.counterWindow.armed;
    const def = to && this.def.states?.states[to];
    if (!to || !def || this.ki < (def.cost ?? 0)) return false;
    this.counterWindow.clear();
    // a counter of his counter is the next of their exchange
    this.counterNo = (this.foe?.counterDepth ?? 0) + 1;
    this.forceState(to);
    this.fatigue.add(counterFatigue(to, this.counterWindow.from, this.counterWindow.tuning));
    // the screen dims at once, over the pause both take (`landBlow`), until he comes out
    this.screenCues.push("dim");
    this.dimmedByCounter = true;
    return true;
  }

  /** Frames everyone stops as his counter comes in. */
  get counterPause(): number {
    return this.counterWindow.tuning.pause;
  }

  /**
   * In his counter, gone or out striking, and not countered: the game slows for
   * it (`CounterTuning.slow`) — where he comes out, and the blow landing, the
   * part a run of teleports lost at full speed.
   */
  get slowsTime(): boolean {
    // not through its pause, which is its own length (`CounterTuning.pause`)
    return !!this.sm && isCounter(this.sm.current) && !this.countered && !this.frozen;
  }

  /** The counter's windows, pause and fatigue — the balance tab's. */
  set counterTuning(tuning: CounterTuning) {
    this.counterWindow.tuning = tuning;
  }

  /** What fills his fatigue and what wears it off — the balance tab's. */
  set fatigueTuning(tuning: FatigueTuning) {
    this.fatigue.tuning = tuning;
  }

  /** How a combo done to him scales — the balance tab's. */
  set scalingTuning(tuning: ScalingTuning) {
    this.combo.tuning = tuning;
  }

  /** A blow he blocked: half a hit's fatigue, so a guard that only guards wears out — never while he is spent. */
  wearGuard(): void {
    const tired = this.def.states?.onTired;
    if (tired && !this.pantsOnFeet && this.sm?.current !== tired) this.fatigue.block();
  }

  /** In a blow, gone in one coming, or with a shot of his out: what a counter is armed against. */
  get attacking(): boolean {
    return attacks(this.sm?.def) || this.thrown > 0;
  }

  /** In a counter, which of an exchange it is (1 the first); 0 in none. */
  get counterDepth(): number {
    return this.sm && isCounter(this.sm.current) ? this.counterNo : 0;
  }

  /** How tired he is, 0..1 — what the HUD's fatigue line draws. */
  get fatigueFraction(): number {
    return this.fatigue.fraction;
  }

  /** His ki, for what spends it from outside: a shot grinding on his brace. */
  get kiLeft(): number {
    return this.ki;
  }

  /** How full the ki meter is, 0..1 — what the HUD's bars draw. */
  get kiFraction(): number {
    return this.maxKi > 0 ? this.ki / this.maxKi : 0;
  }

  /** His states for the end of a round (`match/round.ts`); none, and he cannot be knocked out. */
  get roundStates(): RoundStates | undefined {
    return this.def.states?.round;
  }

  /** His state ends a KO's half speed (`fullSpeed`). */
  get atFullSpeed(): boolean {
    return this.sm?.def.fullSpeed === true;
  }

  /** In the state he starts in and comes back to — the original's move `00`, which a round waits for. */
  get standing(): boolean {
    return !!this.sm && this.sm.current === this.def.states?.initial;
  }

  /** Effect entity this entity's current attack leaves at the point of contact. */
  get attackFx(): string {
    return hitFxOf(this.sm?.def, this.def.states);
  }

  /** The same, for the attack blocked. */
  get attackGuardFx(): string {
    return hitFxOf(this.sm?.def, this.def.states, true);
  }

  /** The effect this entity's blow becomes where it lands, if it is a projectile's (`burstsInto`). */
  get attackBurst(): string | undefined {
    return this.sm?.def.burstsInto;
  }

  /** Which step of its animation this entity is on — an effect's copies wait for one. */
  get animStep(): number {
    return this.stepIndex;
  }

  /**
   * Face whoever is at `x`. The one thing that turns a fighter outside a
   * `turn: true` state, and it exists because knockback is facing-relative:
   * no airborne state recomputes facing, so a fighter hit after crossing the
   * opponent would be thrown *toward* the blow. Turning them first makes every
   * reaction's negative `vx` mean "away" again, and stops the hurt animation
   * playing with their back to it.
   */
  turnToward(x: number): void {
    if (x === this.x) return;
    this.facing = x > this.x ? 1 : -1;
  }

  /**
   * Turn away from a blow **travelling** in `dir` — the same job as
   * `turnToward` for something that has flown past you. See `travels`.
   */
  turnFrom(dir: 1 | -1): void {
    this.facing = dir < 0 ? 1 : -1;
  }

  /**
   * Stop dead for `frames` game frames: no state changes, no movement, no
   * animation. The pause on a connecting hit, applied to both fighters so they
   * stick together for a moment instead of one sliding out of the other.
   */
  freeze(frames: number): void {
    if (frames > this.freezeFrames) this.freezeFrames = frames;
  }

  /** Mid hit pause — nothing about this entity may move, push included. */
  get frozen(): boolean {
    return this.freezeFrames > 0;
  }

  /**
   * Take a blow: enter the reaction the attacker asked for, or this entity's
   * own default. Returns false when neither names a state that exists — the
   * hit still landed, it just has nothing to show for it.
   */
  /** Whether he holds a charge that blocks where he stands (`braces`), whatever his ki: a shot grinds on him (`match/shotsMeet.ts`). */
  get bracing(): boolean {
    return this.sm?.def.braces !== undefined && !this.airborne;
  }

  /** The move he is in meets shots as a shot (`meetsShots`): Freeza's Flaming Headbutt. */
  get meetsShots(): StateDef["meetsShots"] {
    return this.sm?.def.meetsShots;
  }

  /** Enter this entity's block reaction, or pay to block where he stands (`braces`, `meetsShots`), ki and a share of the blow's `damage`, or all of it with no ki. False when it cannot block at all. */
  /** In a state of the combo break: no counter meets it. */
  get breaksCombo(): boolean {
    return !!this.sm?.def.comboBreak;
  }

  /** His combo break's blast: round what is drawn in the drawing he entered its state in, so it stays as it went off. */
  private get blastNow(): BlastCircle | null {
    if (!this.sm?.def.blast) return null;
    const cut = this.blastFit ? undefined : this.frameId && this.def.drawing.cuts[this.frameId];
    const round = cut && roundOf(this.def.drawing.sheet, cut);
    if (round) this.blastFit = blastCircle(round, SHOCK_LOOK.ball.grow);
    return this.blastFit;
  }

  /** His blast's middle across and its reach, world px, where his state has one. */
  get blastAt(): { x: number; reach: number } | undefined {
    const c = this.blastNow;
    const k = this.scale * this.size;
    return c ? { x: this.x + this.facing * c.dx * k, reach: c.reach * k } : undefined;
  }

  /** Gone in a vanish or a counter, or out of one striking with his blow still to land: a combo break beats it. */
  get comingAtHim(): boolean {
    return this.vanished || (!!this.sm?.def.stillsFoe && this.attacking && !this.swing.spent);
  }

  /** In a throw, a seize or an ultimate: no combo break against him. */
  get stopsBreak(): boolean {
    return holds(this.sm?.def, !!this.sm?.inUltimate);
  }

  /**
   * Held the combo break's blast from `fromX`: slid away till his body is past
   * its `reach` (world px), where its ball ends, before the guard's reaction may be left —
   * a guard still held goes back to its stance there, and the stance's shove is none.
   */
  shoveOut(fromX: number, reach: number): void {
    // slid in a reaction of its own where he has one, slowing as Burst Limit's (owner, 2026-12-06)
    if (this.def.states?.states.guard_shoved) this.forceState("guard_shoved");
    const tired = this.def.states?.onTired;
    if (tired && !this.pantsOnFeet && this.sm?.current !== tired) this.fatigue.add(BLAST_GUARD_FATIGUE);
    // his near edge out of it, not his middle: the reach is a blow's, and it lands on his hurt boxes
    const gap = (reach - nearestEdge(fromX, this.boxes("hurt").map((b) => boxToWorld(b, this.placement)))) / this.scale;
    const steps = this.anim?.steps ?? [];
    let frames = this.remaining;
    for (let i = this.stepIndex + 1; i < steps.length; i++) frames += steps[i].dur;
    const free = this.sm?.def.inputsOf?.from;
    if (free !== undefined) frames = Math.min(frames, free - this.stateFrames);
    this.shove = -shoveToClear(gap, frames);
  }

  guardHit(damage: number): boolean {
    const block = blockOf(this.sm?.def, this.def.states, this.ki, this.airborne);
    if (block === null) return false;
    if ("reaction" in block) return this.forceState(block.reaction);
    // where he stands: the state and its clock go on
    this.ki -= block.cost;
    this.bleed(braceToll(damage, block.paid));
    this.shove = block.shove;
    return true;
  }

  /**
   * Take damage, less this fighter's defence and **scaled by how long this
   * combo has already run**, and return what it actually cost. The caller
   * reports that number rather than the one it asked for: a log or a hit
   * counter showing the unscaled figure would be describing a blow nobody took.
   *
   * Health floors at zero; what comes of that is the round's (`match/round.ts`).
   */
  hurtBy(amount: number, again = false, paid = false): number {
    const dealt = this.combo.worth(afterDefence(amount, this.defence), again, paid);
    this.hp = Math.max(0, this.hp - dealt);
    // Counted here rather than beside the reaction, because a blow that is
    // refused a reaction — a jab at someone already on the floor — still landed
    // and is still part of the combo.
    // the reaction is entered before this (`landBlow`), so it is the one this blow put him in
    this.combo.hit(dealt, again, !this.sm?.def.keepsScaling);
    return dealt;
  }

  /**
   * Health his brace costs him (`braceToll`): less his defence, as a blow,
   * but no blow — no combo counts it, no reaction comes of it. Fatigue counts
   * it as damage taken, yet it is never the hit that spends a full gauge,
   * which waits for a blow. Floors at zero; the round decides what that means.
   */
  bleed(amount: number): void {
    const taken = afterDefence(amount, this.defence);
    this.hp = Math.max(0, this.hp - taken);
    if (!this.fatigue.full) this.tire(taken);
  }

  gotHit(blow: Blow): boolean {
    if (!this.def.states) return false;
    // A relaunch spends from a budget the combo owns, and the budget is checked
    // before the reaction is chosen: a blow past the limit is refused for the
    // same reason a jab at a floored fighter is, and looks the same from here.
    if (blow.relaunch && !this.combo.mayLift(blow.move)) return false;
    this.wallSide = 0;
    const again = blow.forces ? undefined : this.sm?.def.ifHitAgain;
    const chosen = reactionFor(again ? hitAgain(again, ++this.hitsAgain) : blow.reaction, this.def.states, this.sm?.def, this.airborne);
    if (chosen === undefined) return false;
    // a reaction given once a combo, given again: its stand-in
    const instead = this.def.states.states[chosen]?.oncePerCombo;
    const state = instead !== undefined && this.combo.gave(chosen) ? instead : chosen;
    if (instead !== undefined) this.combo.give(chosen);
    // Read before entering anything: arriving in a state can reset the combo,
    // and the hold this blow earns is decided by the beating up to it.
    const stun = this.combo.hold(blow.hitstun, blow.again);
    // Counted only now, because a reaction rank refused changed nothing.
    if (blow.relaunch) this.combo.relaunch(blow.move);
    if (!this.forceState(state)) return false;
    const launch = blow.launches?.[state];
    if (launch?.[0] != null) this.vx = launch[0];
    if (launch?.[1] != null) this.vy = launch[1];
    if (blow.pushes !== undefined) this.shove = blow.pushes;
    this.opened = blow.opensChase === true;
    // taken along: the attacker's flight, his forward this one's back, as he faces him
    if (blow.carry) {
      [this.vx, this.vy] = [-blow.carry.vx, blow.carry.vy];
      this.air = { ...this.air, aloft: true, gravity: blow.carry.gravity };
    }
    // After entering, because arriving in a state clears the clock — and this
    // blow's hold is the one thing about the reaction the blow gets to decide.
    this.stun = stun;
    if (blow.burns && this.def.attributes.burn.length > 0) {
      this.burning = true;
      // the original's counter is the game's, shared: where in the fire a burn
      // starts is no fact about the blow, so it starts anywhere
      this.burnFrame = Math.floor(Math.random() * 2 * this.def.attributes.burn.length);
      this.showVariant();
    }
    return true;
  }

  get alt(): boolean {
    return this.altColours;
  }

  set alt(on: boolean) {
    this.altColours = on;
    this.showVariant();
  }

  /** Draw him in one of his colour sets (`palettes.json`), or his own with null. */
  colourSet(name: string | null): void {
    this.set = name;
    this.showVariant();
  }

  /**
   * Be drawn in the palette an arena's lighting gives, as the original loads
   * one per stage ($01:82B5). False, and its own colours kept, when it has
   * no sheet in that palette.
   */
  light(time: string): boolean {
    if (time !== OWN_COLOURS && !this.def.variants.has(time)) return false;
    this.lighting = time === OWN_COLOURS ? null : time;
    this.showVariant();
    return true;
  }

  /**
   * Drawn as what put it out is: his alternate colours and his lighting, where
   * it has a sheet for them — an object in its thrower's OBJ palette.
   */
  dressAs(owner: Entity): void {
    this.alt = owner.altColours;
    this.light(owner.lighting ?? OWN_COLOURS);
  }

  /**
   * Draw the current frame from the fire palette burning is on, or else in
   * the arena's light — burning over, the original reloads the fighter's own
   * palette for the stage (field `0x17`).
   */
  private showVariant(): void {
    const shimmer = this.def.attributes.shimmer;
    const glow = this.sm?.def.glow;
    const glowing = glow !== undefined && this.stateFrames >= glow;
    const win = this.sm?.def.win;
    const winning = win !== undefined && this.stateFrames >= win;
    const run = this.sm?.def.paletteRun;
    const marks = this.sm?.def.paletteAt;
    const running =
      (run && runVariant(this.altColours ? run.alt : run.plain, this.stateFrames)) ??
      (marks && markedVariant(marks, this.stateFrames, this.altColours, (v) => this.def.variants.has(v), this.lighting));
    const blinks = this.sm?.def.blinks;
    const blinking = blinks !== undefined && blinkOn(blinks, this.stateFrames) && this.def.variants.has(CHARGE_VARIANT);
    const variant = running
      ? running
      : blinking
      ? CHARGE_VARIANT
      : this.flashing !== null
      ? (shockVariant(this.def.attributes[this.flashing.kind] ?? [], this.flashing.frame) ?? this.lighting)
      : this.burning
      ? (burnVariant(this.def.attributes.burn, this.burnFrame) ?? this.lighting)
      : shimmer
        ? (shimmerVariant(shimmer, this.shimmerFrame) ?? null)
        : paletteVariant({ lighting: this.lighting, glow: glowing, win: winning, alt: this.altColours, set: this.set }, (v) => this.def.variants.has(v));
    if (variant === this.shownVariant) return;
    this.shownVariant = variant;
    this.applyFrame();
  }

  /** Enter a state because something happened *to* this entity (being hit). */
  forceState(name: string): boolean {
    if (!this.sm?.force(name)) return false;
    this.enterState(true);
    return true;
  }

  /**
   * Everything that happens on arriving in a state, wherever the entity came
   * from. Both routes in — a transition it chose, and a reaction forced on it —
   * must run this, or a state means different things depending on how you got
   * there. That asymmetry is what stopped a knockdown ever leaving the ground:
   * its `launch` was applied only on the transition path, and a knockdown is
   * never transitioned into.
   */
  /** `restart` plays its animation from the top even when the state names the one already playing. */
  private enterState(restart = false): void {
    if (!this.sm) return;
    if (this.sm.current !== this.stintOf) [this.stints, this.stintOf] = [this.stints + 1, this.sm.current];
    if ((this.sm.def.rank ?? 0) > 0) this.dropMoveLight();
    this.attackRest.enter(this.sm.def);
    this.flashOn(this.sm.def);
    // he is held still from here, however soon this one strikes
    if (this.sm.def.freezesFoe) this.foeFreeze = Math.max(this.foeFreeze, this.sm.def.freezesFoe);
    this.opened = false;
    const least = this.sm.def.stunsAtLeast;
    if (least) this.foeStun = { ...this.foeStun, atLeast: Math.max(this.foeStun.atLeast, least) };
    // what it came in with, before it is stopped ($0F:B1EC: fields 0x80, 0x82)
    if (this.sm.def.savesFlight) this.savedFlight = [this.vx, this.vy];
    // a special starts stopped, whatever it was started from ($0D:D7A0)
    if (this.sm.startsStopped) [this.vx, this.vy, this.shove] = [0, 0, 0];
    const sounds = this.quietEntry ? undefined : this.sm.def.sound;
    for (const id of typeof sounds === "string" ? [sounds] : (sounds ?? [])) {
      this.audio?.play(id);
    }
    // Handed over rather than restarted when the next state names the same one:
    // resetting the clock would put an audible hitch at the seam.
    const wanted = this.sm.def.loopSound ?? "";
    if (wanted !== this.hum.id) this.hum = { id: wanted, left: 0 };
    // gone, he leaves the drawing he had, not the first of the state he hides in
    if (this.sm.def.hidden && !this.vanished) this.ghosts.push(new Afterimage(this.view, this.sprite));
    const takesOver = this.sm.def.anim === this.animName && !restart && !this.sm.def.replays;
    this.setAnim(this.sm.def.anim, restart || !!this.sm.def.replays);
    // its cancel window counts from where the animation stands, not from 0
    if (takesOver) this.sm.tookOverAt(this.animPlayed());
    if (!this.sm.def.sameSwing) this.swing.reset();
    // a throw or a scene: the mover is drawn over the body he holds ($20:DF66, $20:E31F)
    if (this.sm.def.type !== undefined || this.sm.def.grab || this.sm.def.seize) this.armed = true;
    this.behind = this.sm.def.behind ?? false;
    if (this.flipsOnLeaving) this.facing = this.facing === 1 ? -1 : 1;
    this.flipsOnLeaving = !!this.sm.def.flipsOnLeaving;
    if (!this.sm.def.keepsApproach) this.approaching = null;
    this.arrived = false;
    this.countered = false;
    this.freed = false;
    this.finaleSaid = { ballLanded: false, finaleDone: false };
    this.shotLanded = false;
    this.clockHeld = false;
    this.landed = false;
    this.walled = false;
    // A state arrives with no hold of its own; only a blow can set one, and it
    // does so straight after forcing the reaction.
    if (!this.sm.def.keepsStun) this.stun = 0;
    // Rank 0 is anything that is not a reaction, so arriving in one is the
    // fighter getting themselves back — which is exactly when a combo ends.
    this.combo.enter(this.sm.def.rank ?? 0);
    // A launch is an impulse, applied once on entry; without one the entity
    // keeps whatever velocity it had, which is what carries a jump through its
    // take-off state into the airborne one.
    this.ki = Math.max(0, this.ki - (this.sm.def.cost ?? 0));
    // A charge survives exactly one hop — into the state that throws it. Any
    // other state clears it, so a charge interrupted by a blow is not still
    // sitting there for the next move that happens to fire something.
    if (!this.sm.def.fires) this.charge = 0;
    // Latched rather than spawned here: what a bolt is allowed to hit is a fact
    // about the pair, so the thing between the fighters takes it off the latch.
    this.fired = this.sm.def.fires ?? null;
    this.groundFx = this.sm.def.groundFx ?? null;
    if (this.sm.def.hurts) this.hurtBy(this.sm.def.hurts);
    this.boostOnEntering();
    this.vanishOnEntering();
    this.shake = this.sm.def.shake ?? null;
    this.shove = this.sm.def.shove ?? 0;
    this.shovedAhead = 0;
    this.stateFrames = 0;
    this.blastFit = null;
    if (!this.sm.def.ifHitAgain) this.hitsAgain = 0;
    this.air = ON_GROUND;
    if (this.sm.def.resumesFlight) [this.vx, this.vy] = this.savedFlight;
    // the shot takes the ball: the original's beam effect replaces it outright
    if (this.sm.def.fires) this.ballRadius = 0;
    const launch = this.sm.def.launch;
    if (launch) {
      // A null component keeps the axis: a bounce sets how high you come back
      // up without claiming to know how fast you were already travelling.
      if (launch[0] !== null) this.vx = launch[0];
      if (launch[1] !== null) this.vy = launch[1];
    }
    const rebound = this.sm.def.rebound;
    if (rebound) this.vy = reboundSpeed(rebound, this.landedAt);
    if (this.sm.def.startsAt) this.jumpTo(this.sm.def.startsAt);
    this.freeze(this.pauseDue);
    this.pauseDue = 0;
  }

  /**
   * Play a single animation and nothing else — no state machine, no physics.
   * Used by the character select and by effects, which *are* entities
   * with no states: one animation, played once, then gone.
   */
  preview(name: string): void {
    this.previewing = true;
    this.setAnim(name);
  }

  /** The thrower's state this shot opens where it lands. */
  get opens(): string | undefined {
    return this.sm?.def.opens;
  }

  /** Not drawn while a scene has him: he goes on being where he is. */
  hide(hidden: boolean): void {
    this.view.visible = !hidden;
  }

  /** No speed left of what moved him, put down on another arena: only `vy`, if he comes in moving up or down. */
  still(vy = 0): void {
    this.vx = 0;
    this.vy = vy;
    this.shove = 0;
  }

  /** A state with `toCentre` goes on toward `x`, the screen's middle, until it arrives. */
  centreOn(x: number): void {
    const to = this.sm?.def.toCentre;
    if (!to || this.arrived) return;
    const off = x - this.x;
    if (Math.abs(off) < to.within * this.scale) {
      this.arrived = true;
      return;
    }
    this.facing = off > 0 ? 1 : -1;
    this.x += this.facing * to.speed * this.scale;
  }

  /** A shot with an `aim` answers a body standing at `y`; anything else ignores it. */
  aimAt(y: number): void {
    const aim = this.sm?.def.aim;
    if (aim && aimsOn(aim, this.stateFrames)) this.vy = aimSpeed(aim, (this.y - y) / this.scale);
  }

  /** Where a spawn goes once its bolt is gone (`onRelease`), if anywhere. */
  get releaseState(): string | undefined {
    return this.def.states?.onRelease;
  }

  /** A non-looping animation has reached its end — for effects, time to go. */
  get finished(): boolean {
    return this.animEnded;
  }

  /**
   * One frame of the fight: one step of his own, or, boosting, as many of
   * his charge's as fit the whole in `BOOST_FRAMES`, the button held for him
   * and the opponent standing still.
   */
  update(input: WorldInput, opponent: Opponent | null, bounds: { min: number; max: number }): void {
    this.goes = Math.sign(this.x - this.lastX);
    this.lastX = this.x;
    this.bounds = bounds;
    if (!this.airborne) this.wallSide = 0;
    this.heldNow = input.holding;
    this.ghosts = this.ghosts.filter((g) => g.tick());
    // coming out: thicker each frame, whole at the end
    if (this.appearing > 0) {
      this.appearing--;
      this.applyFrame();
    }
    this.boosted = 0;
    if (!this.boost) return this.step(input, opponent, bounds);
    const held = { ...NO_INPUT, holding: { ...NO_INPUT.holding, [this.boost.def.hold]: true } };
    for (let steps = this.boost.take(); steps > 0 && this.boost; steps--, this.boosted++) this.step(held, opponent, bounds);
    if (this.boost) this.foeFreeze = 1;
  }

  /** Steps of his own a boost played this frame of the fight, none unboosted: what lives only through his move keeps up with it (`match/projectiles.ts`). */
  boosted = 0;

  /**
   * A boost begins on entering the state its charge begins in, RB held and
   * the ki there; it ends on leaving the charge, the bar paid then — so the
   * ki the charge's own levels ask is still there to pay them.
   */
  private boostOnEntering(): void {
    const def = this.sm?.def;
    if (!def) return;
    if (!this.boost && def.boosts && this.heldNow.boost && this.ki >= def.boosts.needs) {
      this.boost = new Boost(def.boosts);
      this.screenCues.push("dim");
      this.foeFreeze = 1;
    } else if (this.boost && !def.charging && !def.boosts) {
      this.ki = Math.max(0, this.ki - this.boost.def.bar);
      this.screenCues.push("bright");
      this.boost = null;
    }
  }

  /**
   * A vanish: not drawn while in a state that hides him, counted, and come out
   * past the opponent on his far side — the way he flies, off a blow from
   * this one — facing him (`appears`).
   */
  /** Gone in a vanish: the camera leaves him be (`Fighters.keepInView`). */
  get hidden(): boolean {
    return this.vanished;
  }

  private vanishOnEntering(): void {
    const def = this.sm?.def;
    if (!def) return;
    // only his own hiding, his drawing and not his view: a scene hides that,
    // and what he leaves behind is in it; gone as the SNES goes, thinning out
    if (def.hidden && !this.vanished) {
      this.vanished = true;
      this.sprite.visible = this.shadow.visible = false;
    } else if (!def.hidden && this.vanished) {
      this.vanished = false;
      this.sprite.visible = this.shadow.visible = true;
      this.appearing = APPEAR_FRAMES;
    }
    if (def.vanishes) this.chases++;
    if (def.appears !== undefined && this.foe) {
      ({ x: this.x, facing: this.facing } = this.appearPlace(def, this.foe));
      // at his height, flying or not, never below the floor
      if (this.foe.y !== undefined) this.y = Math.min(this.foe.y, this.groundY) - (def.rises ?? 0) * this.scale;
    }
  }

  /** Where coming out into `def` puts him after `foe` (`combat/appearAt.ts`). */
  private appearPlace(def: StateDef, foe: Opponent): { x: number; facing: 1 | -1 } {
    const reach = { past: (def.appears ?? 0) * this.scale, near: (def.appearsNear ?? def.appears ?? 0) * this.scale };
    // behind him: his side away from where this one was, whichever way he goes
    return appearAt(this.x, def.appearsBehind ? { x: foe.x } : foe, reach, this.bounds, this.facing, !!def.appearsBehind);
  }

  /**
   * Gone in a vanish or a counter: where he will come out, were the opponent to
   * stay where he is now — what the camera eases to meanwhile (`Fighters.keepInView`).
   * Null when he is not gone, or no state ahead brings him out.
   */
  get comesOutAt(): number | null {
    if (!this.vanished || !this.sm || !this.foe) return null;
    const ahead = this.comingOut(this.sm.def, 3);
    return ahead ? this.appearPlace(ahead, this.foe).x : null;
  }

  /** The state he comes out in, `depth` hidden states ahead at most. */
  private comingOut(def: StateDef, depth: number): StateDef | null {
    const name = this.comingOutName(def, depth);
    return name ? (this.def.states?.states[name] ?? null) : null;
  }

  /** The name of the state he comes out in, `depth` hidden states ahead at most. */
  private comingOutName(def: StateDef, depth: number): string | null {
    const states = this.def.states?.states ?? {};
    for (const t of def.transitions ?? []) {
      const next = states[t.to];
      if (next?.appears !== undefined) return t.to;
      const deeper = next?.hidden && depth > 1 ? this.comingOutName(next, depth - 1) : null;
      if (deeper) return deeper;
    }
    return null;
  }

  /**
   * The combo break, asked and allowed (`combat/burst.ts`): paid, he bursts
   * where he is — hanging in the air — facing the opponent. A gauge it fills,
   * or full already, spends him: he pants as soon as it is over (owner, 2026-12-06).
   */
  private burstIfFree(opponent: Opponent | null): boolean {
    const states = this.def.states;
    if (!states?.states.burst || !this.sm) return false;
    const where = { ki: this.ki, panting: this.sm.current === states.onTired, foeHolds: !!opponent?.stopsBreak, countered: this.countered };
    if (!mayBurst(this.sm.def, where)) return false;
    this.burstAsk.clear();
    this.counterWindow.clear();
    // its presses spent: no ki blast nor vanish after it
    this.buffer.consume("blast");
    this.buffer.consume("boost");
    this.ki -= BURST_COST;
    if (!this.fatigue.full) this.fatigue.add(BURST_FATIGUE);
    if (this.fatigue.full) {
      this.fatigue.reset();
      this.pantsOnFeet = true;
    }
    if (opponent) this.turnToward(opponent.x);
    this.forceState(this.airborne && states.states.burst_air ? "burst_air" : "burst");
    this.burstBegan = true;
    return true;
  }

  /** His combo break began this frame: a vanish or a counter gone at him is drawn out into its blast (`drawnOut`). */
  takeBurstBegan(): boolean {
    const began = this.burstBegan;
    this.burstBegan = false;
    return began;
  }

  /**
   * Gone in a vanish or a counter as the opponent bursts: out at once where he
   * would have come out — beside him, into the blast — rather than out of reach
   * till it is over (owner, 2026-12-06: the break beats them).
   */
  drawnOut(): void {
    if (!this.vanished || !this.sm) return;
    const out = this.comingOutName(this.sm.def, 3);
    if (out) this.forceState(out);
  }

  /** The combo break's look begins with its blast, on the blast's `from`, round the drawing he bursts in. */
  private shockOn(): void {
    const blast = this.sm?.def.blast;
    const c = this.blastNow;
    const k = this.scale * this.size;
    if (!blast || !c || this.stateFrames !== blast.from || !this.sm) return;
    const held = ballHeldFor(this.def.states?.states ?? {}, this.sm.current);
    this.breakLook.burst(this.x + this.facing * c.dx * k, this.y + c.dy * k, c.start * k, c.reach * k, k, held);
  }



  /** One step of his own: facing, state, movement, animation. */
  private step(input: WorldInput, opponent: Opponent | null, bounds: { min: number; max: number }): void {
    const opponentX = opponent?.x ?? null;
    this.foe = opponent;
    if (this.dimmedByCounter && !this.sm?.def.hidden) {
      this.dimmedByCounter = false;
      this.screenCues.push("bright");
    }
    // spent, he pants once on his feet again: not mid-juggle, not lying (owner, 2026-11-28)
    const tired = this.def.states?.onTired;
    if (this.pantsOnFeet && tired && this.sm && (this.sm.def.rank ?? 0) === 0 && !this.airborne && !this.sm.def.hidden && !this.sm.def.comboBreak) {
      this.pantsOnFeet = false;
      this.forceState(tired);
    }
    if (!opponent?.inCombo) this.chases = 0;
    // a chase holds him still until its blow lands
    // a state with no blow of its own holds him for good: a vanish's coming out, whose last blow did land
    const blowless = this.attackReaction === undefined && this.attackDamage === 0;
    // not one gone in a counter of it: he holds this one, and neither would move again
    // nor one bursting out of it: the combo break beats a vanish and a counter (owner, 2026-12-06)
    if (this.sm?.def.stillsFoe && (blowless || !this.swing.spent) && !this.countered && !opponent?.hidden && !opponent?.breaksCombo) this.foeFreeze = 1;
    // a special out of a combo holds him on a share of its start-up
    if (this.superFlash.on) {
      if (this.superFlash.holds(this.flashHold)) this.foeFreeze = 1;
      this.superFlash.tick();
    }
    if (this.sm?.def.holdsStun) this.foeStun = { ...this.foeStun, hold: true };
    if (this.previewing) {
      // a hold's drawings go step for step with the thrower, who waits out a freeze too
      if (this.freezeFrames > 0) this.freezeFrames--;
      else if (!this.heldStill) this.advanceAnim();
      return;
    }
    if (!this.sm) return;

    // Edges go into the buffer; the state machine reads the buffer, not the
    // edge. This happens **above** the freeze check on purpose: a hit pause is
    // exactly when a player, having just seen the blow land, reaches for the
    // next attack, and an entity that returns before looking at its input
    // throws that press away. The buffer cannot keep what it is never handed.
    if (input.attack) this.buffer.press("attack");
    if (input.guard) this.buffer.press("guard");
    if (input.smash) this.buffer.press("smash");
    if (input.blast) this.buffer.press("blast");
    if (input.strike) this.buffer.press("strike");
    if (input.dash) this.buffer.press("dash");
    // RB's press only (`pressed:boost`), kept as the others are: one in a blow's pause was lost; held, it is read as held
    if (input.boost) this.buffer.press("boost");
    // guard as a blow comes arms a counter, read before a hit pause as every press is;
    // a pause ages no window, or one pressed in a counter's pause would be gone by its strike
    if (!this.frozen) this.counterWindow.tick();
    const ahead = this.facing > 0;
    this.counterWindow.read(
      {
        guardPressed: input.guard,
        boostPressed: input.boost,
        guardHeld: input.holding.guard,
        towards: ahead ? input.right : input.left,
        away: ahead ? input.left : input.right,
        foeAttacking: !!opponent?.attacking,
        ki: this.ki,
        spent: this.fatigue.full,
      },
      // panting, no teleport out of it (owner, 2026-11-28)
      this.def.states?.states.counter && this.sm && this.sm.current !== this.def.states.onTired ? armFor(this.sm.def, this.countered, opponent?.counterDepth ?? 0) : null,
    );
    const hands = { blastPressed: input.blast, boostPressed: input.boost, blastHeld: input.holding.blast, boostHeld: input.holding.boost, aimed: input.down || input.left || input.right };
    this.burstAsk.read(hands, this.countered || counterFrom(this.sm.def) === "reaction", this.frozen);
    // a vanish or a counter coming holds him still, but the break beats it, its pause too (owner, 2026-12-06)
    if (this.freezeFrames > 0 && this.burstAsk.asked && opponent?.comingAtHim && this.burstIfFree(opponent)) this.freezeFrames = 0;
    // the cartridge records the pad in a hit pause too ($0E:829C), so a
    // command's windows count the frames the pause took
    this.pad.record(
      padFrame({ fwd: ahead ? input.right : input.left, back: ahead ? input.left : input.right, up: input.up, down: input.down }, input, input.holding),
    );
    const tap = this.doubleTap.step(this.pad);
    if (tap.pressed) this.buffer.press("dash");
    this.tapDashHeld = tap.held;
    this.airFrames = this.airborne ? this.airFrames + 1 : 0;

    // A hit pause freezes the whole entity, animation included — the pose the
    // blow landed on is exactly what should be held still. The buffer is not
    // ticked below either, so the pause cannot age a press out of existence.
    if (this.freezeFrames > 0) {
      this.freezeFrames--;
      if (this.sm.asksInPause && this.swing.spent && !this.swing.blocked) {
        const next = this.sm.commandInPause(commandsMet(this.def.commands, tablesFor(this.airFrames), this.pad));
        if (next) {
          if (this.sm.pressSpent) this.buffer.consume(this.sm.pressSpent);
          this.enterState(false);
          this.armed = true;
        }
      }
      return;
    }
    // slowed, he sits out the frames between his own, as in a hit pause
    if (this.slowedTo < 1) {
      this.slowClock += this.slowedTo;
      if (this.slowClock < 1) return;
      this.slowClock -= 1;
    } else this.slowClock = 0;
    if (this.burstAsk.asked) this.burstIfFree(opponent);
    this.attackRest.tick();
    if (this.burning) this.burnFrame++;
    // an object's palette run, every 4 frames of its life ($01:84EF)
    if (this.def.attributes.shimmer) {
      this.shimmerFrame++;
      this.showVariant();
    }
    this.showVariant();

    this.stun = stunAfter(this.stun, this.stunAsk);
    this.stunHeld = this.stunAsk.hold && this.stun > 0;
    this.stunAsk = NO_ASK;
    // Below the freeze check with the stun clock: a hit pause freezes both
    // fighters equally and must not decide when the next hit of a multi-hit
    // move arrives.
    this.swing.tick();
    this.hitLight.tick();
    if (this.sm.def.behindAt === this.stateFrames - 1) this.behind = true;
    const { loopUntil: until, loopFrom: from } = this.sm.def;
    const humming = (until === undefined || this.stateFrames < until) && (from === undefined || this.stateFrames >= from);
    if (this.hum.id && humming) {
      if (this.hum.left <= 0) {
        this.audio?.play(this.hum.id);
        this.hum.left = this.sm.def.loopEvery ?? HUM_EVERY;
      }
      this.hum.left--;
    }
    // Below the freeze with every other clock: a hit pause must not pay anybody.
    const fill = this.sm.def.charge;
    if (fill) this.charge = Math.min(1, this.charge + 1 / fill);
    const perFrame = this.sm.def.ki;
    if (perFrame) this.ki = Math.max(0, Math.min(this.maxKi, this.ki + perFrame));
    if (this.kiRegen) this.ki = Math.min(this.maxKi, this.ki + this.kiRegen / 60);
    this.fatigue.rest();

    // Facing is opponent-relative and only changes in states that allow it, so
    // an attack cannot turn around mid-swing.
    const turn = faceOpponent(this.sm.def, this.stateFrames, this.x, opponentX, this.facing);
    this.facing = turn.facing;
    if (turn.turnsBy) this.forceState(turn.turnsBy);

    const fwd = this.facing > 0 ? input.right : input.left;
    const back = this.facing > 0 ? input.left : input.right;
    // Facing-relative, so the readout's → stays forward after a cross-up.
    this.history.record(
      { fwd, back, up: input.up, down: input.down },
      ATTACK_LABELS.filter(([button]) => input[button]).map(([, label]) => label),
    );
    // Live conditions, not latches: true only while they hold. `falling` turns
    // on at the apex; `nearGround` narrows that to the last stretch before
    // touchdown, where the landing pose belongs.
    const falling = this.airborne && this.vy > 0;
    const nearGround = this.nearGround;

    const before = this.sm.current;
    // a held clock: the state sees the same frame again ($20:8DC6)
    if (this.clockHeld) this.sm.setFrame(this.stateFrames);
    // What the state machine reads, built again for a state just entered: the
    // buffer has spent a press by then, and the animation has begun.
    // forward and back as he faces when it is read: a state just entered may have turned him
    const snapshot = (): InputSnapshot => (
      {
        fwd: this.facing > 0 ? input.right : input.left,
        back: this.facing > 0 ? input.left : input.right,
        up: input.up,
        down: input.down,
        attack: this.buffer.has("attack"),
        guard: this.buffer.has("guard"),
        smash: this.buffer.has("smash"),
        boost: this.buffer.has("boost"),
        blast: this.buffer.has("blast"),
        strike: this.buffer.has("strike"),
        dash: this.buffer.has("dash"),
        commands: (this.met = commandsMet(this.def.commands, tablesFor(this.airFrames), this.pad)),
        holding: this.tapDashHeld ? { ...input.holding, dash: true } : input.holding,
      }
    );
    const signals = (): Signals => (
      {
        animEnded: this.animEnded,
        stunEnded: this.stun === 0,
        stunLeft: this.stunHeld ? Infinity : this.stun,
        falling,
        nearGround,
        landed: this.landed,
        walled: this.walled,
        close: this.closeTo(opponentX),
        grab: !!opponent?.throwable && Math.abs(opponent.x - this.x) / this.scale < this.grabRange,
        grabbable: opponent?.throwable ? Math.abs(opponent.x - this.x) / this.scale : undefined,
        distance: opponent ? Math.abs(opponent.x - this.x) / this.scale : undefined,
        // `spent` means this attack has connected — set on a hit and on a block,
        // never on a whiff, which is exactly what a chain is allowed to continue
        // from. It was already recorded for a different reason: an attack may
        // only land once per entry into its state.
        hitConfirmed: this.swing.spent,
        blocked: this.swing.blocked,
        arrived: this.arrived,
        freed: this.freed,
        restingFrom: this.attackRest.from,
        ...this.finaleSaid,
        shotLanded: this.shotLanded,
        health: this.hp,
        ki: this.ki,
        spawnEnded: this.thrown === 0,
        charged: this.charge >= 1,
        combo: opponent?.stunned === true,
        // not at one no blow can touch: RB then does nothing, rather than spend a bar on a miss
        chase: opponent?.chaseable === true && !opponent.outOfReachSoon,
        chased: this.chases,
        flown: opponent?.flown ?? 0,
        landing: opponent?.chaseable === true && opponent.nearGround === true,
        high: opponent?.y !== undefined && (this.groundY - opponent.y) / this.scale > this.jumpPeak,
      }
    );
    const changed = this.sm.update(snapshot(), signals());
    // A press that started a move, or was kept for the next one, is spent, so
    // it cannot start a second one before the buffer has expired.
    if (this.sm.pressSpent) this.buffer.consume(this.sm.pressSpent);
    // Back into the same state is its animation played again (a loop's pass).
    if (changed) this.enterState(changed === before || !!this.sm.def.fromTop);
    // every move begun by a button arms, a blow in it or not: a throw, a shot (recorded)
    if (changed && this.sm.startedByButton) this.armed = true;
    // A state that turns him and has no move to turn in turns him as it begins,
    // before what it takes on that frame: landing past the opponent, an attack
    // pressed as he lands faces him, not the way the jump went.
    if (changed) {
      const turn = faceOpponent(this.sm.def, 0, this.x, opponentX, this.facing);
      if (!turn.turnsBy) this.facing = turn.facing;
    }
    // the state just entered takes what is asked on its first frame (`StateMachine.entered`)
    const through = this.sm.def;
    const next = changed ? this.sm.entered(snapshot(), signals()) : null;
    if (next) {
      // left on its first frame, a state that turns him with a move of its own turns him
      // on the spot: idle passed through between a string and the next, mashed, faces him
      if (!this.sm.def.turnsBy) this.facing = faceOpponent({ ...through, turnsBy: undefined }, 0, this.x, opponentX, this.facing).facing;
      if (this.sm.pressSpent) this.buffer.consume(this.sm.pressSpent);
      this.enterState(false);
      if (this.sm.startedByButton) this.armed = true;
    }
    this.buffer.tick();

    // Velocities are authored in sprite pixels, like box coordinates, and X is
    // facing-relative (+ = forward); scaling to screen px happens here so the
    // data stays independent of SCALE.
    // the move's handler first, then the body moves — the original's order
    const { vx, vy, ...air } = applyAir({ ...this.air, vx: this.vx, vy: this.vy }, this.sm.def.air, this.stateFrames);
    [this.vx, this.vy, this.air] = [vx, vy, air];
    if (this.airborne) {
      const flying = this.facing * this.vx;
      // only against a body in the air too: Goku's spin kick flies on over one on the ground, Sender `a1` slows on one it knocked up
      this.x += (this.pressed && opponent?.airborne ? pressedSpeed({ x: this.x, vx: flying }, { x: opponent.x, vx: opponent.groundVx }) : flying) * this.scale;
      this.y += this.vy * this.scale;
      this.vy = fall({ ...air, vx, vy: this.vy }, this.gravity);
      // a body still rising is not landing: a journey up brings him in from below the floor ($01:8D46)
      if (this.y >= this.groundY && this.vy >= 0) {
        this.y = this.groundY;
        // Only the fall stops. Touching the ground does not delete horizontal
        // speed — a body skidding at 4.5 px a frame is still skidding — and
        // pretending it does made every bounce start from nothing, so the state
        // that followed had to invent a speed it could not know.
        this.landedAt = this.vy;
        this.vy = 0;
        this.landed = true;
        // the fire goes out when the body lands, its own palette back ($0D:CB47)
        this.burning = false;
      }
    } else {
      this.y = this.groundY;
      const approach = this.sm.def.approach;
      if (approach && this.stateFrames === approach.until) this.approaching = null;
      if (approach && this.stateFrames === approach.at && opponentX !== null) {
        this.turnToward(opponentX);
        this.approaching = approachSpeed(approach, (opponentX - this.x) / this.scale);
      }
      const own = this.groundVx;
      // a shove stands in for his own speed ($0D:C955), so only a body with none takes the average
      const vx = this.pressed && this.shove === 0 && opponent ? pressedSpeed({ x: this.x, vx: own }, { x: opponent.x, vx: opponent.groundVx }) : own;
      this.x += (vx + this.facing * this.shove) * this.scale;
      const rush = this.sm.def.rush;
      if (rush && !this.arrived && rushing(rush, this.stateFrames) && opponentX !== null) {
        const { dx, arrived } = rushStep(rush, (opponentX - this.x) / this.scale);
        this.x += dx * this.scale;
        this.arrived = arrived;
      }
      this.shove = shoveAfter(this.shove, this.stateFrames + 1 + this.shovedAhead, this.sm.def.shoveFor);
    }
    const unbounded = this.x;
    this.x = Math.max(bounds.min, Math.min(bounds.max, this.x));
    if (this.x !== unbounded) {
      this.walled = true;
      this.wallSide = Math.sign(unbounded - this.x);
    }
    const ball = this.sm.def.ball;
    const up = activeBall(ball, this.stateFrames);
    if (up) this.ballAt = up.at;
    this.ballRadius = nextRadius(this.ballRadius, ball, this.stateFrames);
    this.bandFrames = this.sm.def.band && this.beamHead !== null ? this.bandFrames + 1 : 0;
    for (const [at, c] of this.sm.def.screen ?? []) if (at === this.stateFrames) this.screenCues.push(c);
    // the combo break's look counts his own frames: held still in the hit pause its blast lands with, as he is,
    // so a blast that lands looks as one that misses, a pause in it (owner, 2026-12-07)
    this.breakLook.step(!!this.sm.def.burstBall);
    this.aura.step(!!this.sm.def.aura);
    this.auraAlso.step(!!this.sm.def.auraAlso);
    this.shockOn();
    const pillar = this.sm.def.pillar;
    if (this.pillarRun && !this.clockHeld) this.pillarRun.t++;
    if (pillar && !this.clockHeld && this.stateFrames === (pillar.from ?? 0)) this.pillarRun = { def: pillar, t: 0 };
    // taken by the fighters with the entry's groundFx; a beat on the first frame replaces it
    if (trailAt(this.sm.def.trail, this.stateFrames)) this.groundFx = this.sm.def.trail!.fx;
    if (this.fading) {
      this.fading.gone++;
      const { band, frames, gone } = this.fading;
      if (bandHeights(band, frames, gone).head === 0) this.fading = null;
    }
    if (!this.clockHeld) for (const id of soundsOn(this.sm?.def.soundsAt, this.stateFrames)) this.audio?.play(id);
    const delays = this.sm?.def.delaysStep;
    if (!this.clockHeld && delays?.at === this.stateFrames) for (const id of this.anim?.steps[delays.step]?.sfx ?? []) this.audio?.playRom(id);
    if (!this.clockHeld) this.stateFrames++;

    // thrown in one pose, landing in another, kept through the touchdown
    const landing = landingPose(this.sm.def, this.airborne && this.vy > 0 ? (this.groundY - this.y) / this.scale : undefined);
    if (landing !== undefined) this.setAnim(landing);
    if (!this.clockHeld) this.advanceAnim();
  }

  /** Push the simulation state into the display objects. */
  render(showBoxes: boolean): void {
    this.sprite.x = this.x + quiverOffset(this.stateFrames, this.sm?.def.quivers) * this.scale;
    const dip = dipAt(this.sm?.def.dips, this.stateFrames);
    this.sprite.y = this.y + ((this.sm?.def.hover ? hoverOffset(this.stateFrames) : 0) + dip) * this.scale;
    const flip = this.heldFlipped ? -1 : 1;
    this.sprite.scale.set(flip * this.facing * this.scale * this.size, flip * this.scale * this.size);
    this.renderShadow();
    // the aura round every drawing his animation plays, so it does not jump as they change
    const drawings = this.heldDrawing ? [this.heldDrawing] : [...new Set(this.anim?.steps.map((st) => st.frame) ?? [])];
    this.auraAlso.show(this.sm?.def.auraAlso, {}, this.def, drawings, this.heldDrawing ?? this.frameId, this.sprite);
    this.aura.show(this.sm?.def.aura, grownBy(this.sm?.def), this.def, drawings, this.heldDrawing ?? this.frameId, this.sprite);

    this.ballG.clear();
    this.bandG.clear();
    const thrown = this.thrownBall;
    if (thrown && thrown.radius > 0) this.ballG.circle(thrown.x, thrown.y, thrown.radius * this.scale).fill(BALL_COLOUR);
    if (this.sweep) {
      const { apex, x, half, floor } = this.sweep;
      this.ballG.poly([apex[0], apex[1], x - half * this.scale, floor, x + half * this.scale, floor]).fill(BALL_COLOUR);
    }
    for (const b of this.bars) this.ballG.rect(b.x, b.y, b.w, b.h).fill(BALL_COLOUR);
    this.drawPillar();
    // kind 4: 2 × size tall, 2 px over the floor (y 0xC6), across the screen and past its sides
    const fb = this.floorBand;
    const { ball: hitBall, pillar } = this.hitLight;
    if (hitBall) this.ballG.circle(hitBall.x, hitBall.y, hitBall.radius * this.scale).fill(BALL_COLOUR);
    if (pillar) {
      const k = this.scale;
      this.ballG.rect(pillar.x - pillar.half * k, this.groundY + k - PILLAR_HEIGHT * k, 2 * pillar.half * k, PILLAR_HEIGHT * k).fill(BALL_COLOUR);
    }
    if (fb) this.ballG.rect(this.x - BAND_REACH, fb.y - (2 + fb.size) * this.scale, 2 * BAND_REACH, 2 * fb.size * this.scale).fill(BALL_COLOUR);
    if (this.ballRadius > 0) {
      const [dx, dy] = this.ballAt;
      const k = this.scale * this.size;
      this.ballG.circle(this.x + this.facing * dx * k, this.y + dy * k, this.ballRadius * k).fill(BALL_COLOUR);
    }
    this.breakLook.draw(this.sprite);
    const band = this.sm?.def.band;
    if (band && this.beamHead !== null) this.drawBand(band, this.bandFrames, 0, this.beamHead);
    else if (this.fading) this.drawBand(this.fading.band, this.fading.frames, this.fading.gone, this.fading.head);

    this.boxG.clear();
    const boxes = showBoxes ? this.currentStep()?.boxes : undefined;
    if (!boxes) return;
    // Same conversion the collision uses, so the overlay shows what actually hits.
    const at = this.placement;
    for (const b of boxes) {
      const r = boxToWorld(b, at);
      // One window pixel, however far the view scales the world.
      this.boxG.rect(r.x, r.y, r.w, r.h).stroke({ color: BOX_COLORS[b.type] ?? 0xffffff, pixelLine: true });
    }
  }

  /** A journey's: his shadow in his own colours whatever the arena's light (owner, 2026-11-07). */
  plainShadow = false;

  private renderShadow(): void {
    const step = this.currentStep();
    const size = step && this.def.frames.get(step.frame)?.shadow ? shadowSize(this.y / this.scale) : null;
    const id = size === null ? null : shadowFrame(size);
    const ft = id === null ? undefined : this.def.frames.get(id);
    this.shadow.visible = ft !== undefined;
    if (!ft || id === null) return;
    const variant = this.shownVariant && !this.plainShadow ? this.def.variants.get(this.shownVariant)?.get(id) : undefined;
    this.shadow.texture = variant ?? ft.tex;
    this.shadow.anchor.set(ft.anchor[0] / ft.w, ft.anchor[1] / ft.h);
    this.shadow.scale.set(this.scale);
    this.shadow.position.set(this.x, this.groundY);
  }

  private drawBand(band: BandDef, frames: number, gone: number, head: number): void {
    const k = this.scale * this.size;
    const base = this.x + this.facing * band.from[0] * k;
    const y = this.y + band.from[1] * k;
    const h = bandHeights(band, frames, gone);
    const [b, t] = [(h.base * k) / 2, (h.head * k) / 2];
    this.bandG.poly([base, y - b, head, y - t, head, y + t, base, y + b]).fill(BALL_COLOUR);
  }

  // --- animation playback --------------------------------------------------

  private currentStep(): Step | null {
    if (!this.anim || this.anim.steps.length === 0) return null;
    return this.anim.steps[Math.min(this.stepIndex, this.anim.steps.length - 1)];
  }

  /** Frames of the running animation played so far: the steps before this one, and this one's spent part. */
  private animPlayed(): number {
    const steps = this.anim?.steps ?? [];
    const before = steps.slice(0, this.stepIndex).reduce((n, s) => n + s.dur, 0);
    return before + Math.max(0, (steps[this.stepIndex]?.dur ?? 0) - this.remaining);
  }

  private setAnim(name: string, restart = false): void {
    // The guard is what lets walk_fwd → walk_back keep one cycle running rather
    // than stutter. `restart` is for the opposite case: being hit again while
    // already reeling has to play the reaction from the top, or the second blow
    // silently fails to refresh how long the defender is helpless.
    if (name === this.animName && !restart) return;
    const anim = this.def.animations[name];
    if (!anim) {
      console.warn(`[entity] unknown animation "${name}"`);
      return;
    }
    this.animName = name;
    this.anim = anim;
    this.stepIndex = 0;
    this.animEnded = false;
    this.remaining = Math.max(1, anim.steps[0]?.dur ?? 1);
    this.plays++;
    this.spawnedSteps.clear();
    this.stepBegins();
  }

  private applyFrame(): void {
    const step = this.currentStep();
    if (!step) return;
    const frame = this.heldDrawing ?? step.frame;
    const ft = this.def.frames.get(frame);
    if (!ft) return;
    const variant = this.shownVariant ? this.def.variants.get(this.shownVariant)?.get(frame) : undefined;
    const drawn = variant ?? ft.tex;
    // coming out of a vanish: built up from a lattice of pixels
    this.sprite.texture = this.appearing > 0 ? dithered(drawn, Math.round((1 - this.appearing / APPEAR_FRAMES) * DITHER_LEVELS)) : drawn;
    this.sprite.anchor.set(ft.anchor[0] / ft.w, ft.anchor[1] / ft.h);
  }

  private advanceAnim(): void {
    if (!this.anim || this.anim.steps.length === 0) return;
    this.remaining -= 1;
    if (this.remaining > 0) return;
    if (this.heldToScript && this.currentStep()?.hold) return;
    if (staysOnStep(this.sm?.def, this.stepIndex, this.stateFrames, this.swing.spent)) {
      this.stepIndex = heldTurn(this.sm!.def, this.stepIndex);
      if (this.stepIndex !== this.sm!.def.holdStep) this.remaining = Math.max(1, this.currentStep()?.dur ?? 1);
      return;
    }

    this.stepIndex += 1;
    if (this.stepIndex >= this.anim.steps.length) {
      if (this.anim.loop || this.sm?.def.animLoops) {
        this.stepIndex = 0;
      } else {
        this.stepIndex = this.anim.steps.length - 1;
        this.animEnded = true;
      }
    }
    this.remaining = Math.max(1, this.currentStep()?.dur ?? 1);
    // A held last step is not a new one beginning: its sound has played.
    if (!this.animEnded) this.stepBegins();
    else this.applyFrame();
  }

  private stepBegins(): void {
    this.applyFrame();
    const step = this.currentStep();
    const delayed = this.sm?.def.delaysStep?.step === this.stepIndex;
    if (!this.sm?.def.muted && !delayed) for (const id of step?.sfx ?? []) this.audio?.playRom(id);
    if (step?.voice !== undefined) this.audio?.playLine(step.voice);
    // placed now, while the facing is the step's; the fighters spawn them
    if (this.spawnedSteps.has(this.stepIndex)) return;
    this.spawnedSteps.add(this.stepIndex);
    for (const { name, at: [dx, dy], rides } of step?.spawns ?? [])
      this.stepSpawns.push({ name, x: this.x + this.facing * dx * this.scale, y: this.y + dy * this.scale, facing: this.facing, at: [dx, dy], rides });
  }

  /** What its state asked of the screen since the last ask — taken once. */
  takeScreen(): ScreenCue[] {
    return [...this.screenCues.splice(0), ...this.breakLook.takeCues()];
  }

  /** The effects the animation's steps put out since the last ask (`Step.spawns`), in world px — taken once. */
  takeStepSpawns(): { name: string; x: number; y: number; facing: 1 | -1; at: [number, number]; rides?: "state" }[] {
    return this.stepSpawns.splice(0);
  }
}
