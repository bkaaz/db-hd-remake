import type { StateDef, StatesFile, Transition } from "../entity/states";
import { beamFrom, beamOf } from "./beam";
import { chainLinks, framesOf, type Link } from "./chains";
import type { ShakeDef } from "../camera/shake";
import type { HitLightKind } from "./hitLight";
import { hopFrom, landing, type Hop } from "./hop";
import { withHitTypes } from "./hitTypes";
import { aimed, aimsIn, bare, closeIn, KI_CHARGE, restIn, throwIn, type Aim } from "./rushEntries";
import { activeEndOf, startupOf, type AnimSteps } from "./swing";
import { a1Close, withReach, type Side } from "./rushReach";

/**
 * A fighter's rush built from picks, one animation a slot — what the debug
 * panel tries live and what the data of an accepted rush is (`combat.md`, The
 * buttons). Everything but the choice is computed: the step forward from each
 * blow's wind-up, the cancel window as the longest that is still a combo.
 *
 * Pure: plain data in and out.
 */

/** Attack's line, in the order it walks it. */
export const RUSH = ["rush_1", "rush_2", "rush_3", "rush_4", "rush_5", "rush_6"] as const;
/** The enders, each asked for by its direction + Smash off any depth of it (`AIMS`). */
export const ENDERS = ["smash_1", "smash_2", "smash_3"] as const;
/**
 * A1 thrown at an opponent within his `closeRange.attack` — Goku's knee where
 * a kick would reach past him (owner, 2026-11-25). It leads on as A1 does;
 * not picked, A1 is thrown at any range.
 */
export const CLOSE = "rush_1_close";
/** Frames before its blow a rush blow's hop leaves the floor: up as the blow comes out. */
const HOP_LEAD = 3;

/** Whether `name` is one of Attack's blows of the rush, A1–A6 or the close A1: what pays its attacker ki on landing. */
export const isRushBlow = (name: string): boolean => (RUSH as readonly string[]).includes(name) || name === CLOSE;
/**
 * Smash alone, S0 (owner, 2026-12-01): picked as a slot, but no ender — no
 * direction asks for it and its ways in are the common states', so picking
 * it gives the state only its blow.
 */
export const PLAIN = "smash";
export type Slot = (typeof RUSH)[number] | (typeof ENDERS)[number] | typeof CLOSE | typeof PLAIN;
export const SLOTS: readonly Slot[] = ["rush_1", CLOSE, ...RUSH.slice(1), PLAIN, ...ENDERS];
/** The slots the rush links to and times its windows by: Smash alone has its own way in (`PLAIN_SMASH`). */
const LINKED: readonly string[] = SLOTS.filter((s) => s !== PLAIN);

/** What a slot plays, and how its blow is taken; no `type`, the slot's own. */
export interface Pick {
  anim: string;
  type?: string;
  /** Px a frame forward through its wind-up, over the rush's step: a dash in mid-string, Goku's A2's (owner, 2026-12-01). */
  lunge?: number;
  /** The shove its reaction takes, px a frame, − back: Gohan's A5 sending him off for A6 to dash after (owner, 2026-12-01). */
  pushes?: number;
  /** Off the floor on the blow, from his wind-up's last frames, landing as a jump does: Piccolo's A6 (owner, 2026-12-05). */
  hop?: Hop;
  /** Px a frame forward while its hit boxes are out, over the rush's step: Mr. Buu's A3, the original's slide on his back (owner, 2026-12-05). */
  slides?: number;
  /** None of the rush's step, wind-up or blow: Mr. Buu's A1, which reaches far enough standing (owner, 2026-12-05). */
  still?: true;
}
/** A slot not picked is not in the rush: Attack's line stops at its first gap. */
export type Picks = Partial<Record<Slot, Pick>>;

/** An ender charged with what is his own (`combat/smashCharge.ts`). */
export interface Charged {
  ender: string;
  /**
   * The step of its animation he stops on to charge, where the wind-up's
   * last pose is in the air — Gohan's Smash alone, crouching before the
   * Zankuu Kyaku's leap (owner, 2026-11-26). Past it the wind-up plays on.
   */
  stopOn?: number;
  /** Heard as the charge reaches its top level: Gohan's cry, his Rushing Suki Combo's (owner, 2026-11-27). */
  fullCry?: string;
  /** The backdrop's shake as its top level's blow lands, weaker and shorter at the second; none below (`camera/shake.ts`; owner, 2026-11-27). */
  chargeShake?: ShakeDef;
  /** What its second and top levels' blows light where they land, the second's smaller: Gohan's ball, his Rushing Suki Combo's (owner, 2026-11-27). */
  chargeLight?: HitLightKind;
  /** S1's: what he throws coming out of a vanish, his S1's first level where none is named — Goku's air kick. */
  chaseAnim?: string;
  /** S1's: sprite px over the opponent's feet he comes out at for it, none at his height — a blow aimed down, Gohan's kick. */
  chaseRises?: number;
  /** S1's: off it into the fall the moment it lands, rather than hanging in its pose — Gohan's (owner, 2026-11-27). */
  chaseFalls?: boolean;
  /** S1's: what he strikes down with coming out of a vanish above him, RB and down: none, no such vanish — Goku's air punch. */
  chaseDownAnim?: string;
  /** S1's: sprite px over the opponent's feet for it, VANISH_ABOVE where none is named. */
  chaseDownRises?: number;
  /** A hop on its blow, his own where the ender has none: Cell's S3, his up sender's kick from a small leap (owner, 2026-12-04). */
  hop?: Hop;
  /**
   * His own drive on the blow's pose in place of the ender's, by level, and it
   * stops where the blow lands: Mr. Buu's S1, the Planet Attack's flight head
   * first, longer the more it is charged (owner, 2026-12-05). `cycles`: the
   * blow's poses play over in turn through it, not its last held — 140 and 141.
   */
  lunge?: { hold: number[]; speed: number[]; cycles?: boolean };
}

/** Section file `rush.json`: the rush the owner accepted, all `npm run states` needs to make it. No `step`, `DEFAULT_STEP`. */
export interface RushFile {
  picks: Picks;
  step?: Step;
  /**
   * The enders charged by holding Smash (`combat/smashCharge.ts`): Goku's first
   * (owner, 2026-11-26); one written out says what is his own.
   */
  charge?: (string | Charged)[];
  /**
   * What his counter strikes with, his chase's blow where none is named
   * (`combat/counter.ts`) — Gohan's air kick, his chase's blow being aimed at
   * a body in flight and drawn low against one standing (owner, 2026-11-28).
   */
  counterAnim?: string;
  /**
   * The state back + Smash starts, standing and off any blow of the rush: the
   * fighter's own move, from a list of roles — Goku's Spin Kick, an overhead;
   * Gohan's Knee Slasher, a dash-in (owner, 2026-11-29; audit §4).
   */
  back?: string;
}

/**
 * How each end of the rush is taken unless a pick says (owner, 2026-11-25):
 * the line's last blow, whichever slot it is (owner, 2026-11-29), and S1 send
 * him off, S2 floors him, S3 lifts him. A blow the line goes on from is a
 * `flinch`.
 */
export const EFFECTS: Partial<Record<Slot, string>> = { smash_1: "knockback", smash_2: "down", smash_3: "launch" };
const LINE_END = "knockback";

/** How `slot` is taken where no pick says: a blow the line goes on from a flinch, its last `LINE_END`, an ender its `EFFECTS`. */
export function ruleType(slot: Slot, last: boolean): string | undefined {
  if ((ENDERS as readonly string[]).includes(slot)) return EFFECTS[slot];
  return last ? LINE_END : "flinch";
}

/**
 * Frames after a blow of the rush or a Smash, landed or not, before that same
 * attack again — a new rush, the same Smash (owner, 2026-11-29/30): neither is
 * thrown again and again, and any other follows at once.
 * A landing that follows a blow says it again, to count from its end.
 */
export const ATTACK_REST = 30;

/**
 * What a whole rush is worth, split evenly over Attack's line, the same for
 * every fighter however many blows his has: character is the rhythm and the
 * reach, not the damage (owner, 2026-11-29; audit §8). A1c is worth A1.
 */
export const RUSH_DAMAGE = 50;
/** What a direction + Smash's blow is worth uncharged; a charge multiplies it (`smashCharge.ts`). */
export const ENDER_DAMAGE = 14;

/** Blow `i` of a line of `n`: the rush's damage split so the line sums to it exactly. */
const shareOf = (i: number, n: number): number => Math.round((RUSH_DAMAGE * (i + 1)) / n) - Math.round((RUSH_DAMAGE * i) / n);

/** The blows that step forward: Attack's whole line, its last too, or it falls short. Every S is thrown where he stands (owner, 2026-11-25). */
const STEPS = new Set<Slot>([...RUSH, CLOSE]);

/** An animation as the rush reads it: its poses too, to tell a whole blow. */
export interface BlowAnim extends AnimSteps {
  loop?: boolean;
  steps: (AnimSteps["steps"][number] & { frame: string })[];
}

/** Px a frame forward: through the wind-up, then from the frame the hit box is out. */
export interface Step {
  windup: number;
  hit: number;
}

/**
 * The direction that asks Smash for each ender, wherever Smash is pressed — in
 * the rush and out of it (owner, 2026-11-25; S1 forward and S2 back since
 * 2026-11-26). Smash alone in the rush is Smash alone, as standing.
 */
export const AIMS: Record<(typeof ENDERS)[number], Aim> = { smash_1: "fwd", smash_2: "back", smash_3: "down" };

/**
 * Where a blow of the line goes when its animation ends: idle, but for his own
 * blow picked again, which goes on as it did — Buu's A1 into its second part.
 */
function endOf(state: StateDef | undefined, anim: string): Transition {
  return (goesOn(state, anim) && state!.transitions!.find(partEnd)) || { when: "animEnd", to: "idle" };
}

/** `state` plays `anim` and is the first part of a blow of several: its animation's end goes on to the next. */
function goesOn(state: StateDef | undefined, anim: string): boolean {
  return state?.anim === anim && !!state.transitions?.some(partEnd);
}

const partEnd = (t: Transition): boolean => t.when === "animEnd" && t.to !== "idle";

/**
 * `file` with its rush made of `picks`: Attack walks the line, a direction +
 * Smash leaves it for the ender it asks for at any depth, Smash alone for
 * Smash; Attack's blows step forward by `step`; each cancel window is the
 * longest that keeps the depth's own ways on — Attack, and off every blow but
 * the line's last every ender — a combo, never past its
 * animation, and open at least a frame where none can be. A slot new to the file starts as a copy of its neighbour's
 * state — rush_5 of rush_4, an ender of `smash` — for its damage and sounds.
 */
export function withRush(file: StatesFile, anims: Record<string, BlowAnim>, baseHitstun: number, picks: Picks, step: Step, ownBack?: string, reachFoe?: Side): StatesFile {
  // his own back + Smash, unless a blow is picked for S2 over it (the panel's)
  const back = picks.smash_2 ? undefined : ownBack;
  const states: Record<string, StateDef> = { ...file.states };
  const gap = RUSH.findIndex((s) => !picks[s]);
  const line = gap === -1 ? [...RUSH] : RUSH.slice(0, gap);
  const enders = ENDERS.filter((e) => picks[e]);
  const make = (slot: Slot, base: StateDef, type: string | undefined, exits: Transition[]) => {
    const { anim, type: picked, lunge, pushes, hop, slides, still } = picks[slot]!;
    const startup = startupOf(anims[anim]);
    // the pick's push is its slot's alone: not handed to the slot after, made from this one
    const { cancelBy: _old, velAt: own, holdStep: _held, holdFrames: _until, rests: _rest, pushes: _push, ...rest } = base;
    // his own blow of several parts picked again keeps its own step, none if it had none
    const blow: StateDef["velAt"] = slides === undefined ? [[startup, step.hit]] : [[startup, slides], [activeEndOf(anims[anim]), step.hit]];
    const made: StateDef["velAt"] = still ? [[0, 0]] : startup === 0 ? blow : [[0, lunge ?? step.windup], ...blow];
    const velAt = goesOn(base, anim) ? own : STEPS.has(slot) ? made : undefined;
    // a window only where a way out asks for one: a charge's own ways are not cancels
    const cancels = exits.some((t) => [t.when].flat().includes("cancelable"));
    states[slot] = {
      ...rest,
      anim,
      ...((picked ?? type) !== undefined && { type: picked ?? type }),
      ...(velAt && { velAt }),
      ...(pushes !== undefined && { pushes }),
      ...(cancels && { cancelBy: framesOf(anims[anim]) }),
      ...(hop && hopFrom(hop, 0, Math.max(0, startup - HOP_LEAD))),
      rests: ATTACK_REST,
      restsAs: "rush",
      transitions: hop ? landing(exits) : exits,
    };
  };
  // the ways on that time each window: Attack down the line, and off every
  // blow but the last each ender a direction asks for (owner, 2026-11-29)
  const own = new Map<string, Set<string>>();
  const beam = beamOf(states);
  line.forEach((slot, i) => {
    const next = line[i + 1];
    const exits: Transition[] = [
      ...(next ? [{ when: ["cancelable", "pressed:attack"], to: next }] : []),
      ...enders.map((e) => ({ when: ["cancelable", ...aimed(AIMS[e])], to: e })),
      ...(back ? [{ when: ["cancelable", ...aimed("back")], to: back }] : []),
      ...(states.smash ? [PLAIN_SMASH] : []),
      // his beam, X1, off every blow of the line (`combat/beam.ts`)
      ...(beam ? [beamFrom(beam)] : []),
      ...followUps(states[slot] ?? states[line[i - 1]], back).filter((t) => t.to !== beam),
      endOf(states[slot], picks[slot]!.anim),
    ];
    const type = ruleType(slot, !next);
    make(slot, states[slot] ?? states[line[i - 1]], type, exits);
    states[slot] = { ...states[slot], damage: shareOf(i, line.length) };
    own.set(slot, new Set(next ? [next, ...enders] : []));
    if (i === 0 && picks[CLOSE]) {
      make(CLOSE, states[CLOSE] ?? states[slot], type, exits);
      states[CLOSE] = { ...states[CLOSE], damage: shareOf(0, line.length) };
      own.set(CLOSE, own.get(slot)!);
    }
  });
  for (const e of enders) {
    make(e, states[e] ?? blowOf(states.smash), EFFECTS[e], [...followUps(states[e], back), { when: "animEnd", to: "idle" }]);
    states[e] = { ...states[e], damage: ENDER_DAMAGE, restsAs: e };
  }
  closeIn(states, CLOSE, line.length > 0 && !!picks[CLOSE]);
  // Smash alone rests too, its charge's levels taking it over (`smashCharge.ts`); his own back + Smash all through
  const plain = picks[PLAIN];
  if (states.smash) states.smash = { ...states.smash, ...(plain && { anim: plain.anim, damage: ENDER_DAMAGE, ...(plain.type && { type: plain.type }) }), rests: ATTACK_REST, restsAs: "smash" };
  if (back) restsAlong(states, back);
  aimsIn(states, [...enders.map((e): [string, Aim] => [e, AIMS[e]]), ...(back ? [[back, "back"] as [string, Aim]] : [])], [...ENDERS, ...(back ? [back] : [])]);
  // not out of the ki charge, whose ways into an ender withCharge makes, and only those
  for (const name of KI_CHARGE) if (back && states[name]) states[name] = { ...states[name], transitions: (states[name].transitions ?? []).filter((t) => t.to !== back) };
  // last, so the ways in made above wait out the rest too
  const smashes = ["smash", ...ENDERS, ...(back ? [back] : [])];
  restIn(states, { rush_1: "!resting:rush", [CLOSE]: "!resting:rush", ...Object.fromEntries(smashes.map((s) => [s, `!resting:${s}`])) });
  throwIn(states);
  // each window from the margin of its tightest way on, open to the end; one
  // no window makes a combo is still open a frame, to be taken all the same.
  // Narrowed as far as a hit opens it; a miss keeps the frame its swing ends.
  const open = new Map<string, number>();
  for (const link of rushLinks({ ...file, states }, anims, baseHitstun)) {
    if (!own.get(link.from)?.has(link.to)) continue;
    const by = Math.max(link.opensOnHit, states[link.from].cancelBy! + link.margin);
    open.set(link.from, Math.min(open.get(link.from) ?? Infinity, by));
  }
  for (const [slot, by] of open) states[slot] = { ...states[slot], cancelBy: Math.min(states[slot].cancelBy!, by) };
  const stopped: Slot[] = line.slice(0, -1);
  if (line.length > 1 && picks[CLOSE]) stopped.push(CLOSE);
  for (const slot of stopped) states[slot] = safeStopped(states[slot], anims[states[slot].anim], baseHitstun);
  withReach(file, states, anims, line, baseHitstun, reachFoe);
  dashTo(file, states, anims, line[0]);
  return { ...file, states };
}

/**
 * A blow the line goes on from, made to leave no advantage if the string stops
 * on it (audit 2026-11-29, §10): its stance held until the defender is free,
 * however late in its active frames it landed. Cancel on hit skips the hold,
 * so a string that goes on is as fast as before; only stopping, or a miss
 * past its window, pays it. A blow of several parts goes on by its
 * animation's end and is left as it is.
 */
function safeStopped(def: StateDef, anim: BlowAnim | undefined, baseHitstun: number): StateDef {
  if (!anim || def.transitions?.some(partEnd)) return def;
  const hitstun = withHitTypes({ initial: "", states: { def } }).states.def.hitstun ?? baseHitstun;
  const until = activeEndOf(anim) + hitstun;
  return until > framesOf(anim) ? { ...def, holdStep: anim.steps.length - 1, holdFrames: until } : def;
}

/**
 * The dashes made his: flown in his free dash's run (`m0a_2`, `m0b_2`), a
 * clash thrown back in its stop (`m0a_3`), where he has them, its first pose
 * where not (owner, 2026-11-30); the homing one set
 * down close (`stop`; at the tip of A1's reach it stopped too far off), where
 * his A1 lands with the near edge of its box, against himself.
 */
function dashTo(file: StatesFile, states: Record<string, StateDef>, anims: Record<string, BlowAnim>, first: string | undefined): void {
  for (const [fly, run] of [["dash_home_fly", "m0a_2"], ["dash_home_fly_s", "m0a_2"], ["dash_chase_fly", "m0a_2"], ["dash_chase_under", "m0a_2"], ["dash_away_fly", "m0b_2"], ["dash_clash", "m0a_3"]] as const) {
    if (states[fly] && anims[run]) states[fly] = { ...states[fly], anim: run };
  }
  if (!first) return;
  const side = { states: withHitTypes({ ...file, states }), anims };
  const close = a1Close(side, side, first);
  if (!Number.isFinite(close)) return;
  // the same flight with Smash pressed in it sets him down where the plain one does
  for (const name of ["dash_home_fly", "dash_home_fly_s", "dash_chase_fly"]) {
    const fly = states[name];
    if (fly?.rush) states[name] = { ...fly, rush: { ...fly.rush, stop: Math.max(0, Math.floor(close)) } };
  }
}

/** The states a fighter stands, walks, crouches, jumps or lands in: where a move he started ends. */
const NEUTRAL = new Set(["idle", "walk_fwd", "walk_back", "crouch_down", "crouch", "stand_up", "land", "jump_up", "jump_fwd", "jump_back", "jump_fall"]);

/**
 * Every state of a move from `start` to where it hands him back — Goku's Spin
 * Kick, its landing, the Knee Slash it may go on into — rests on leaving, so
 * the rest counts from the end of the whole move.
 */
function restsAlong(states: Record<string, StateDef>, start: string): void {
  const seen = new Set<string>();
  const next = [start];
  while (next.length > 0) {
    const name = next.pop()!;
    if (seen.has(name) || NEUTRAL.has(name) || !states[name] || states[name].rank) continue;
    seen.add(name);
    states[name] = { ...states[name], rests: ATTACK_REST, restsAs: start };
    for (const t of states[name].transitions ?? []) next.push(t.to);
  }
}

/**
 * What a new ender takes of `smash`: its blow — what it costs, sounds like
 * and is taken as — and nothing of how Smash alone moves, Goku's a hop
 * (owner, 2026-11-26).
 */
function blowOf(smash: StateDef | undefined): StateDef {
  const { anim = "", vel, turn, type, damage, hitSound, blockSound, hitFx } = smash ?? ({} as StateDef);
  return { anim, vel, turn, type, damage, hitSound, blockSound, hitFx, transitions: [] };
}

/**
 * A slot's own ways out of the rush — Goku's specials off any of his blows
 * (owner, 2026-11-25): the slot's, not the animation's, so they outlive a new
 * pick; a new slot takes its neighbour's. Its ways on down the line, to an
 * ender and to idle are the rush's. A special does not narrow the window,
 * which stays the combo's: it need not be one itself.
 */
function followUps(def: StateDef | undefined, back?: string): Transition[] {
  return (def?.transitions ?? []).filter((t) => isFollowUp(t) && t.to !== back);
}

function isFollowUp(t: Transition): boolean {
  return t.when !== "animEnd" && !LINKED.includes(t.to) && !isPlainSmash(t);
}

/**
 * Smash alone in the rush is Smash alone, as standing: an ender is asked for
 * with its direction, at any depth (owner, 2026-11-26).
 */
const PLAIN_SMASH: Transition = { when: ["cancelable", "pressed:smash"], to: "smash" };
const isPlainSmash = (t: Transition) => t.to === PLAIN_SMASH.to && bare(t) === [PLAIN_SMASH.when].flat().join();

/** The rush's links, slot to slot, with the sum each lives or dies by (`chainLinks`). */
export function rushLinks(file: StatesFile, anims: Record<string, AnimSteps>, baseHitstun: number): Link[] {
  const from = new Set<string>([...RUSH, CLOSE]);
  return chainLinks(withHitTypes(file), anims, baseHitstun).filter((l) => from.has(l.from) && LINKED.includes(l.to));
}

/**
 * How fast a rush steps where its fighter says nothing: Goku's as the owner
 * accepted it, half the Quad Kick's (2026-11-24).
 */
export const DEFAULT_STEP: Step = { windup: 1.1875, hit: 0.625 };

/** The step his rush_1 takes now, or the default for a fighter whose does not step. */
export function stepOf(file: StatesFile): Step {
  const velAt = file.states.rush_1?.velAt;
  if (!velAt || velAt.length === 0) return DEFAULT_STEP;
  // the last is the hit's pace, a reach's more (`withReach`) given back before it
  return { windup: velAt[0][1], hit: velAt[velAt.length - 1][1] };
}
