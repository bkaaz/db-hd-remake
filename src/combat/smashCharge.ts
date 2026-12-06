import { KI_A_POINT } from "../match/shotsMeet";
import type { StateDef, StatesFile, Transition } from "../entity/states";
import { HIT_TYPES } from "./hitTypes";
import { aimed, type Aim, KI_CHARGE } from "./rushEntries";
import { AIMS, type Charged } from "./rushSlots";
import type { ShakeDef } from "../camera/shake";
import { startupOf, type AnimSteps } from "./swing";
import { DUST_EVERY, hopFrom, landing, type Hop } from "./hop";

/**
 * An ender charged by holding Smash (owner, 2026-11-26): he stops on the
 * wind-up's pose and lets go on the release — the plain blow before the first
 * level, then three levels, each worth more and sending him further. Each level
 * begins with a flash, to be let go on in a combo; the second with a sound too.
 * Each level past the first costs ki: where he cannot pay for the next he
 * lets go at once, with the level he has (owner, 2026-11-26); while he holds, every blow is blocked where he stands for ki, and
 * lands once he has too little — the throw and the push are what answer it.
 * Begun in a combo it starts at the first level and reaches the second in a
 * few frames, so a charged ender can still end the rush; held longer, the
 * combo is his to drop. Only letting go of Smash does anything; at the top it
 * lets go of itself.
 *
 * With RB (boost) held the charge plays fast to its top, for what it costs and
 * a bar more (`boosts`, `entity/boost.ts`); without the ki it is the plain
 * blow, at once all the same.
 *
 * Laid over the states `withRush` made, from the ender as it is there, so a
 * new pick of it is charged as it was. Pure: plain data in and out.
 */

/**
 * How each level of an ender sends him, over the reaction it is taken with:
 * that much higher (`lift`) and further (`send`), none to three. `types`
 * take a level's blow another way, none its own: S1's charged levels send
 * him off flat to the wall, its tap still staggers him; S2's leave him
 * crumpling, longer each level, a new combo's opening, and its top breaks a
 * guard (`breaksFrom`); S3's tap lifts him low, so he is soon down (owner,
 * 2026-11-26).
 */
interface Sending {
  lift: readonly number[];
  send: readonly number[];
  types?: readonly (string | undefined)[];
  breaksFrom?: number;
  /** The shove each level's reaction takes in place of its own, none its own: S2's less the harder (owner, 2026-11-26). */
  push?: readonly (number | undefined)[];
  /**
   * He drives forward on the blow's pose, held that many frames longer, that
   * fast, raising dust: S1's kick stays out and slides further each level,
   * S2's a little way (owner, 2026-11-26).
   */
  lunge?: { hold: readonly number[]; speed: readonly number[]; stops?: boolean; cycles?: boolean };
  /**
   * He hops on the blow, `rise` up each level and `ahead` forward, a puff of
   * dust as he leaves the floor, and takes the opponent up with him, level
   * (`carries`): Smash alone, Goku's up sender's hop (owner, 2026-11-26).
   * Once his blow is spent he has the air's own moves, a jump's — no chain
   * of the air's own.
   */
  hop?: Hop;
  /** Its hop takes him along, level (`carries`), and leaves a jump's moves once the blow is spent: Smash alone. */
  carries?: boolean;
  /**
   * The opponent its top sends flying may be chased: RB, a bar, and he
   * vanishes, comes out past him and throws this ender's first level again,
   * sending him back — three times a combo (owner, 2026-11-26).
   */
  chases?: boolean;
  /** Its blow, at any level, opens the same chase where it lands, whatever it sends him into: S3's and Smash's (owner, 2026-11-26). */
  opensChase?: boolean;
}

const SENDING: Record<string, Sending> = {
  smash_1: {
    lift: [1, 1, 1.1, 1.2],
    send: [1, 1, 1.25, 1.6],
    types: [undefined, "sendoff", "sendoff", "sendoff"],
    lunge: { hold: [6, 8, 10, 12], speed: [1.5, 2.5, 3.5, 4.5] },
    chases: true,
  },
  smash_2: {
    lift: [1, 1, 1, 1],
    send: [1, 1, 1, 1],
    // stunned at every level, the tap a little, and never pushed away: he stays in reach (owner, 2026-11-27)
    types: ["crumple_0", "crumple", "crumple_2", "crumple_3"],
    breaksFrom: 3,
    push: [0, 0, 0, 0],
    lunge: { hold: [2, 3, 4, 5], speed: [0.6, 1, 1.4, 1.8] },
  },
  smash_3: { lift: [0.5, 1.1, 1.2, 1.35], send: [1, 1.3, 1.6, 2], opensChase: true },
  // tapped it floors him, the attacker's momentum; charged it stuns, a new combo's opening, its top breaking a guard (owner, 2026-11-29)
  smash: {
    lift: [1, 1, 1, 1],
    send: [1, 1, 1, 1],
    types: ["down", "crumple", "crumple_2", "crumple_3"],
    breaksFrom: 3,
    push: [undefined, 0, 0, 0],
    lunge: { hold: [2, 3, 4, 5], speed: [0.6, 1, 1.4, 1.8] },
  },
};
/** The level the charge's light and shake begin at: the first is a plain blow still (owner, 2026-11-27). */
const EFFECTS_FROM = 2;
/** A level's light, its share of the top's: the second's a little smaller. */
const LIGHT_SIZE = [0, 0, 0.75, 1];

/** A charged level's shake: the top's as named, a pattern weaker and a third shorter each level below. */
function shakeAt(top: ShakeDef, level: number): ShakeDef {
  const below = 3 - level;
  return { pattern: Math.max(0, top.pattern - below), frames: Math.round((top.frames * level) / 3) };
}

/** The enders that charge. */
export const CHARGEABLE = Object.keys(SENDING);

/** Frames from the ender's start each level is reached at, standing; the last, when it lets go of itself. */
const LEVEL_AT = [10, 25, 45] as const;
const FULL = 60;
/** Frames from the first level to the second, begun in a combo. */
const COMBO_TO_SECOND = 5;
/** What each level is worth over the plain blow: none, then the three — the top about 30 on an ender's 14 (owner, 2026-11-29). */
const DAMAGE = [1, 1.4, 1.8, 2.15];
/** Ki each level past the first costs on reaching it — the first is free (owner, 2026-11-26). */
const LEVEL_COST = 5;
/** Ki each blow blocked while he braces costs: a shot's point's price, one for both (owner, 2026-12-06). */
const BRACE_COST = KI_A_POINT;
/**
 * Frames a stunned opponent is left past what the blow takes to land, as a
 * charge begun in a combo reaches its second level: time to let go on its cue,
 * not to hold on for free (owner, 2026-11-27).
 */
const STUN_MARGIN = 6;
const costOf = (level: number) => (level > 1 ? LEVEL_COST : 0);
/** What RB costs over the whole charge, to have it at once: a bar of the meter (owner, 2026-11-26). */
const AT_ONCE_COST = 10;
/** A vanish: what it costs, how long he is gone, how often a combo. He comes out as far past the opponent as his blow reaches. */
const VANISH_COST = 10;
const VANISH_FRAMES = 3;
const VANISH_LIMIT = 3;
/** Heard as he vanishes: the teleport's, as Goku's sounds it (owner, 2026-11-26). */
const VANISH_SOUND = "teleport_29";
/**
 * Frames the opponent flies before a vanish starts coming out after him:
 * pressed sooner, he stays gone the longer (owner, 2026-11-26). From then the
 * opponent hangs where he is for VANISH_FRAMES, and he comes out: a body
 * falling on through them would reach the floor, where the high reel cannot
 * be touched (`combat/hitGate.ts`; owner, 2026-11-27).
 */
const VANISH_FLOWN = 10;
/** Each chase after the first sends him this much faster again; above a jump's height, down (owner, 2026-11-26). */
const CHASE_QUICKENS = 0.25;
/** A side chase sends him this much faster across than the charged top it chases, no higher: quick, not floaty (owner, 2026-11-27). */
const CHASE_SPEED = 1.4;
/** Frames from his coming out to the chase's hit box: its wind-up cut to this, whatever the blow (owner, 2026-11-27). */
const CHASE_WINDUP = 3;
/** Frames the chase's blow holds its pose past its own, hanging in the air, the leg out (owner, 2026-11-26). */
const CHASE_HOLD = 12;
/** Where he may be when the opponent flies off: off the blow, about on his feet, or falling off the last chase. */
const CHASE_FROM = ["idle", "walk_fwd", "walk_back", "land", "jump_fall"];
/** The ki charge (LB), which a direction + Smash breaks off into the blow at once. */
/** The top level whitens the screen when it lands, as a beam does. */
const TOP_FLASH = 8;
/** Frames of his charge colours, then of his own, by level, the first on reaching it: none before the first. */
const BLINKS = [undefined, 6, 4, 2];
/**
 * The charge's one sound, on reaching the second level: Saiyan Meteor's ball
 * charging (owner, 2026-11-26) — not the ki charge's hum, not the
 * Kamehameha's charge, and none on the other levels.
 */
const CHARGE_SOUND = "ball_2d";
const CUES = [undefined, undefined, CHARGE_SOUND, undefined];

/** What a fighter's own about an ender's charge (`rush.json`'s `charge`). */
export type ChargeOptions = Omit<Charged, "ender">;

/** `file` with every ender of `rush.json`'s `charge` charged, each from the state the rush made it — after `withRush`, or a new pick keeps the old holds. */
export function withCharges(file: StatesFile, anims: Record<string, AnimSteps>, charge: readonly (string | Charged)[] = []): StatesFile {
  return charge.reduce((f, c) => (typeof c === "string" ? withCharge(f, anims, c) : withCharge(f, anims, c.ender, c)), file);
}

/** `file` with `ender` charged: its holds, its releases, and its way into them. */
export function withCharge(file: StatesFile, anims: Record<string, AnimSteps>, ender: string, { stopOn, fullCry, chargeLight, chargeShake, chaseAnim, chaseRises, chaseFalls, chaseDownAnim, chaseDownRises, hop: own, lunge: drive }: ChargeOptions = {}): StatesFile {
  if (!SENDING[ender]) throw new Error(`${ender} does not charge: ${CHARGEABLE.join(", ")} do`);
  const sending: Sending = { ...SENDING[ender]!, ...(own && { hop: own }), ...(drive && { lunge: { ...drive, stops: true } }) };
  const s3 = file.states[ender];
  if (!s3) throw new Error(`${ender} is not picked: nothing to charge`);
  const hold = (n: number) => `${ender}_charge_${n}`;
  const COMBO_HOLD = `${ender}_charge_1_combo`;
  const release = (n: number) => `${ender}_lv${n}`;
  const vanish = `${ender}_vanish`;
  const chase = `${ender}_chase`;
  // what this puts on the ender, to take out before putting it back
  const ours = (t: Transition) =>
    t.to.startsWith(`${ender}_charge_`) || t.to === vanish || (t.to === release(0) && [t.when].flat()[0] === "held:boost");
  const shape = shapeOf(s3.anim, anims, stopOn);
  const others = (s3.transitions ?? []).filter((t) => !ours(t));
  // asked only while he is still winding up: a press held after the blow is
  // out starts nothing, or it strikes twice (owner's recording, 2026-11-26)
  const held = (to: string, extra: string[] = []): Transition => ({ when: [`frames:${shape.decide}`, `!frames:${shape.poseEnd}`, "held:smash", ...extra], to });
  // the reaction each level sends him into, and how far: its own launch scaled
  const scaled = (v: number | null, by: number) => (v === null ? null : Math.round(v * by * 100) / 100);
  const sent = (level: number): Partial<StateDef> => {
    const retyped = sending.types?.[level];
    const reaction = HIT_TYPES[retyped ?? s3.type ?? ""]?.onHit;
    const base = reaction ? file.states[reaction]?.launch : undefined;
    const launch = base && [scaled(base[0], sending.send[level]), scaled(base[1], sending.lift[level])];
    return {
      ...(retyped && { type: retyped }),
      ...(reaction && launch && { launches: { [reaction]: launch as [number | null, number | null] } }),
    };
  };
  const boostCost = AT_ONCE_COST + [1, 2, 3].reduce((sum, level) => sum + costOf(level), 0);
  // the blow's poses driven forward, from `start`, the frame of the state they begin on
  // the blow's last pose is the one held: the knee at its highest, S2's (owner, 2026-11-26)
  const lunge = (level: number, start: number, { blowStep, blowFrames, lastBlow }: Shape): Partial<StateDef> => {
    if (!sending.lunge || blowStep < 0) return {};
    const until = start + blowFrames + sending.lunge.hold[level];
    return {
      holdStep: lastBlow,
      holdFrames: until,
      ...(sending.lunge.cycles && lastBlow > blowStep && { holdFrom: blowStep }),
      velAt: [[start, sending.lunge.speed[level]], [until, 0]],
      trail: { fx: "dust", every: DUST_EVERY, from: start, to: until },
      ...(sending.lunge.stops && { stopsOnContact: true }),
    };
  };
  // the hop from `start`, the frame of the state it begins on
  const hop = (level: number, start: number, blowFrom: number, { blowFrames }: Shape): Partial<StateDef> => {
    const hopping = sending.hop;
    if (!hopping) return {};
    return {
      ...hopFrom(hopping, level, start),
      ...(sending.carries && {
        carries: true,
        // the blow spent, what a jump falling may do
        inputsOf: { state: "jump_fall", only: "buttons", from: blowFrom + blowFrames },
      }),
    };
  };
  // off the floor, he comes down as from a jump: his landing where he touches it, the fall where the blow ends above it (Cell's S3, owner 2026-12-04)
  const landed = (ways: Transition[]): Transition[] => (sending.hop ? landing(ways) : ways);
  // the wind-up's last pose may carry the swing: heard as the blow goes, never while he charges
  const swingAt = ({ pose, swings }: Shape, at?: number): Partial<StateDef> => (swings ? { delaysStep: { step: pose, ...(at !== undefined && { at }) } } : {});
  const states: Record<string, StateDef> = {
    ...file.states,
    // RB held: the charge played fast (`entity/boost.ts`), or the plain blow at once where he cannot pay for it (owner, 2026-11-26)
    [ender]: {
      ...s3,
      ...sent(0),
      // from its start though the rush blow before played the same animation:
      // Gohan's S2 is his A2's punch, handed over at its last step it would end at once
      replays: true,
      // the tap is the level-0 blow too, not only what the charge lets go of
      ...(sending.push?.[0] !== undefined && { pushes: sending.push[0] }),
      ...swingAt(shape, shape.poseEnd),
      boosts: { hold: "smash", frames: FULL, bar: AT_ONCE_COST, needs: boostCost },
      ...lunge(0, shape.startup, shape),
      // a frame before the blow is out: in the air when it lands, or there is no flight to take him along on
      ...hop(0, shape.startup - 1, shape.startup, shape),
      transitions: landed([
        // the boost is asked as the blow begins, never once it is under way
        { when: ["held:boost", "!frames:1", `!ki:${boostCost}`], to: release(0) },
        held(COMBO_HOLD, ["combo"]),
        held(hold(0)),
        ...others,
      ]),
    },
  };
  // charging ki: a direction + Smash breaks it off into the blow, at once
  // Smash alone after every direction's, as standing
  const direction = AIMS[ender as keyof typeof AIMS] as Aim | undefined;
  for (const name of KI_CHARGE.filter((k) => states[k])) {
    const aim: Transition = { when: direction ? aimed(direction) : ["pressed:smash"], to: ender };
    const rest = (states[name].transitions ?? []).filter((t) => t.to !== ender);
    const after = direction ? 0 : rest.reduce((last, t, i) => ([t.when].flat().includes("pressed:smash") ? i + 1 : last), 0);
    states[name] = { ...states[name], transitions: [...rest.slice(0, after), aim, ...rest.slice(after)] };
  }
  const holdState = (level: number, to: string, after: number): StateDef => ({
    anim: s3.anim,
    vel: [0, 0],
    turn: false,
    holdStep: shape.pose,
    ...swingAt(shape),
    // no blow: the animation's hit box is past the step it holds
    damage: 0,
    braces: BRACE_COST,
    charging: true,
    ...(costOf(level) > 0 && { cost: costOf(level) }),
    ...(BLINKS[level] !== undefined && { blinks: BLINKS[level] }),
    ...(CUES[level] !== undefined && { sound: CUES[level] }),
    transitions: [
      { when: "!held:smash", to: release(level) },
      // the next level not to be paid for: let go now, with this one
      ...(level < 3 && costOf(level + 1) > 0 ? [{ when: `!ki:${costOf(level + 1)}`, to: release(level) }] : []),
      { when: `frames:${after}`, to },
    ],
  });
  states[hold(0)] = holdState(0, hold(1), LEVEL_AT[0] - shape.decide);
  states[hold(1)] = holdState(1, hold(2), LEVEL_AT[1] - LEVEL_AT[0]);
  // begun in a combo: his stun stands still to the second level, which leaves him
  // enough of it to be hit by that level let go at once (`combat/stunHold.ts`)
  states[COMBO_HOLD] = { ...holdState(1, hold(2), COMBO_TO_SECOND), holdsStun: true };
  states[hold(2)] = { ...holdState(2, hold(3), LEVEL_AT[2] - LEVEL_AT[1]), stunsAtLeast: shape.afterPose + STUN_MARGIN };
  states[hold(3)] = { ...holdState(3, release(3), FULL - LEVEL_AT[2]), ...(fullCry && { sound: fullCry }) };
  for (let level = 0; level < 4; level++) {
    // the level's own launch, none of the plain blow's, and no boost of its own: it is let go of, not begun
    // nor its start over: a level takes the pose over from the charge
    const { transitions: _, launches: __, boosts: ___, replays: ____, ...blow } = s3;
    states[release(level)] = {
      ...blow,
      anim: s3.anim,
      ...(s3.damage !== undefined && { damage: Math.round(s3.damage * DAMAGE[level]) }),
      // a level he paid ki to reach keeps the scaling's floor for paid blows
      ...(costOf(level) > 0 && { paid: true }),
      ...sent(level),
      ...swingAt(shape, 0),
      // let go past the wind-up: the blow's pose comes at once
      ...lunge(level, shape.afterPose, shape),
      ...hop(level, Math.max(0, shape.afterPose - 1), shape.afterPose, shape),
      ...(level === 3 && { hitFlash: TOP_FLASH }),
      ...(level >= EFFECTS_FROM && chargeLight && { hitLight: chargeLight, ...(level < 3 && { hitLightSize: LIGHT_SIZE[level] }) }),
      ...(level >= EFFECTS_FROM && chargeShake && { hitShake: shakeAt(chargeShake, level) }),
      ...(sending.breaksFrom !== undefined && level >= sending.breaksFrom && { breaksGuard: true }),
      ...(sending.push?.[level] !== undefined && { pushes: sending.push[level] }),
      // charged, it braces as the charge did until the blow is over, its return not (owner, 2026-12-06)
      braces: BRACE_COST,
      bracesFor: shape.afterPose + shape.blowFrames,
      // a level is let go of, not begun: no throw for the other button
      transitions: landed(others.filter((t) => t.to !== "throw")),
    };
  }
  if (sending.opensChase) opening(states, [ender, ...[0, 1, 2, 3].map(release)]);
  if (sending.chases) {
    const own = [ender, ...[0, 1, 2, 3].map(release)];
    const blowIn = (anim: string | undefined) => {
      const its = anim ? anims[anim]?.steps : shape.steps;
      if (!its) throw new Error(`${ender}'s chase names ${anim}, no animation of his`);
      const hits = (st: (typeof its)[number]) => (st.boxes ?? []).some((b) => b.type === "hit");
      const out = its.reduce((last, st, i) => (hits(st) ? i : last), -1);
      const startsAt = windUpCut(its);
      // the blow's last pose held, as long again as CHASE_HOLD
      return { out, until: its.slice(0, out + 1).reduce((n, st) => n + st.dur, 0) + CHASE_HOLD, box: its[out], ...(startsAt > 0 && { startsAt }) };
    };
    const faster = (sent: StateDef["launches"]) =>
      sent && Object.fromEntries(Object.entries(sent).map(([to, [vx, vy]]) => [to, [vx === null ? null : Math.round(vx * CHASE_SPEED * 100) / 100, vy]])) as StateDef["launches"];
    const side = blowIn(chaseAnim);
    const kinds: Chase[] = [
      // beside him, the blow sending him on at the top's speed
      { vanish, chase, asks: [], anim: chaseAnim, hold: [side.out, side.until], appears: reachOf(side.box), appearsNear: middleOf(side.box), ...(chaseRises !== undefined && { rises: chaseRises }), ...(chaseFalls && { falls: true }), startsAt: side.startsAt, launches: faster(states[release(3)].launches) },
    ];
    if (chaseDownAnim) {
      const down = blowIn(chaseDownAnim);
      // over him, the blow driving him into the floor: asked first, down held
      kinds.unshift({ vanish: `${ender}_vanish_down`, chase: `${ender}_chase_down`, asks: ["held:down"], anim: chaseDownAnim, hold: [down.out, down.until], appears: middleOf(down.box), rises: chaseDownRises ?? VANISH_ABOVE, type: "spike", startsAt: down.startsAt });
    }
    for (const kind of kinds) chased(states, release(1), kind, kinds);
    chasedFrom(states, own, kinds);
  }
  return { ...file, states };
}

/** Where a charge's animation stops and strikes: the pose held, when the press is read, when the blow comes. */
interface Shape {
  steps: AnimSteps["steps"];
  startup: number;
  blowStep: number;
  lastBlow: number;
  blowFrames: number;
  pose: number;
  poseEnd: number;
  decide: number;
  /** Let go, what is left of the wind-up past the pose before the blow is out. */
  afterPose: number;
  /** The pose carries the swing's sound: heard as the blow goes, never while he charges. */
  swings: boolean;
}

/**
 * `name`'s shape: he stops on the wind-up's last pose, the one before the
 * blow, or the one `stopOn` names — asked while it still has frames to run,
 * or there is nothing to stop on.
 */
function shapeOf(name: string, anims: Record<string, AnimSteps>, stopOn?: number): Shape {
  const steps = anims[name]?.steps ?? [];
  const hits = (st: (typeof steps)[number]) => (st.boxes ?? []).some((b) => b.type === "hit");
  const startup = startupOf(anims[name]);
  const blowStep = steps.findIndex(hits);
  const lastBlow = steps.reduce((last, st, i) => (hits(st) ? i : last), -1);
  const pose = stopOn ?? blowStep - 1;
  const poseFrom = steps.slice(0, Math.max(pose, 0)).reduce((n, st) => n + st.dur, 0);
  const poseEnd = poseFrom + (steps[pose]?.dur ?? 0);
  const decide = poseEnd - 2;
  if (pose < 0 || pose >= blowStep || decide < Math.max(poseFrom, 1)) throw new Error(`${name}'s wind-up's last pose is too short to stop on`);
  const blowFrames = steps.slice(blowStep, lastBlow + 1).reduce((n, st) => n + st.dur, 0);
  return { steps, startup, blowStep, lastBlow, blowFrames, pose, poseEnd, decide, afterPose: startup - poseEnd, swings: (steps[pose]?.sfx ?? []).length > 0 };
}

/** Sprite px past the far edge of the blow that a vanish puts the opponent's middle: beside him, not on him, his body still in reach (owner, 2026-11-26). */
const VANISH_BESIDE = 12;

/** Sprite px above the opponent's feet a vanish over him comes out at, to strike him down. */
const VANISH_ABOVE = 20;

/** Sprite px ahead of him the middle of a step's hit box lies: where a vanish over him, or on his near side, puts the opponent. */
/**
 * Frames of `steps` to skip so its blow comes out CHASE_WINDUP frames before
 * its first hit box — a blow out of a teleport, a chase's or a counter's,
 * swung at once; none where its wind-up is no longer than that.
 */
export function windUpCut(steps: AnimSteps["steps"]): number {
  const first = steps.findIndex((st) => (st.boxes ?? []).some((b) => b.type === "hit"));
  return steps.slice(0, Math.max(0, first)).reduce((n, st) => n + st.dur, 0) - CHASE_WINDUP;
}

function middleOf(step: AnimSteps["steps"][number] | undefined): number {
  const box = (step?.boxes ?? []).find((b) => b.type === "hit") as { x?: number; w?: number } | undefined;
  return Math.round((box?.x ?? 0) + (box?.w ?? 0) / 2);
}

/** Sprite px ahead of him a vanish puts the opponent: the far edge of a step's hit box and a little more. */
function reachOf(step: AnimSteps["steps"][number] | undefined): number {
  const box = (step?.boxes ?? []).find((b) => b.type === "hit") as { x?: number; w?: number } | undefined;
  return Math.round((box?.x ?? 0) + (box?.w ?? 0) + VANISH_BESIDE);
}

/**
 * The vanish off a top that sends him flying: RB while he flies, a bar, gone
 * a moment, out past him facing him while he stands still, and `blow` again —
 * from the ender, its levels, the chase itself and about on his feet.
 */
/**
 * `own` opening the chase an S1 made (its ways in, as he has them standing):
 * the blow marks where it lands as one to chase, and the vanishes are taken
 * from the blow. Made after S1's, none without it.
 */
function opening(states: Record<string, StateDef>, own: string[]): void {
  // the vanishes and the dash after him alike
  const chasing = (t: Transition) => !!states[t.to]?.vanishes || t.to === DASH_CHASE;
  const ways = (states.idle?.transitions ?? []).filter(chasing);
  for (const name of own.filter((n) => states[n])) {
    const rest = (states[name].transitions ?? []).filter((t) => !chasing(t));
    states[name] = { ...states[name], opensChase: true, transitions: [...ways, ...rest] };
  }
}

/** One way a vanish chases: what asks for it, where he comes out, what he throws and how it takes him. */
interface Chase {
  vanish: string;
  chase: string;
  asks: string[];
  anim?: string;
  hold: [step: number, until: number];
  appears: number;
  appearsNear?: number;
  rises?: number;
  type?: string;
  launches?: StateDef["launches"];
  /** Into the fall as the blow lands, no pose held. */
  falls?: boolean;
  /** Frames into the blow it starts. */
  startsAt?: number;
}

function chased(states: Record<string, StateDef>, blow: string, { vanish, chase, anim, hold, appears, appearsNear, rises, type, launches, falls, startsAt }: Chase, all: Chase[]): void {
  const struck = states[blow];
  // out where he is, in the air too, hanging there until the blow is out
  const hang = { airborne: true, air: [[0, { vx: 0, vy: 0, gravity: 0 }]] as StateDef["air"] };
  const gone = { anim: anim ?? struck.anim, vel: [0, 0] as [number, number], turn: false, ...hang, damage: 0, hidden: true, invulnerable: true, pushless: true };
  const out = `${vanish}_out`;
  states[vanish] = {
    ...gone,
    cost: VANISH_COST,
    sound: VANISH_SOUND,
    vanishes: true,
    // coming out once he has flown far enough, sooner where the flight is
    // ending (Smash's low lift), at once once he flies no more (a wall)
    transitions: [
      { when: `flown:${VANISH_FLOWN}`, to: out },
      { when: "landing", to: out },
      { when: "!chase", to: out },
    ],
  };
  // the opponent held where he is while he comes out, so a low flight is still in reach
  states[out] = { ...gone, stillsFoe: true, transitions: [{ when: `frames:${VANISH_FRAMES}`, to: chase }] };
  // the blow played whole, its wind-up too: he comes out of nothing, already in
  // reach, so no lunge; sending him at the top's speed every time, to the edge;
  // a fall like a jump's once it is thrown
  // nor its brace: a chase comes out of nothing, braced against nothing
  const { velAt: _slide, holdFrames: _held, holdStep: _out, trail: _dust, launches: _sent, braces: _b, bracesFor: _bf, transitions = [], ...where } = struck;
  states[chase] = {
    ...where,
    // a bar of ki for it: its damage keeps the scaling's floor for paid blows
    paid: true,
    ...(anim && { anim }),
    ...(type && { type }),
    ...(launches && { launches, quickens: CHASE_QUICKENS, sinksAbove: true }),
    appears,
    ...(appearsNear !== undefined && { appearsNear }),
    ...(rises !== undefined && { rises }),
    replays: true,
    forces: true,
    stillsFoe: true,
    ...hang,
    // entered part-way, its hang keyed to where it starts, or it never begins
    ...(startsAt !== undefined && { startsAt, air: [[startsAt, hang.air![0][1]]] as StateDef["air"] }),
    ...(!falls && { holdStep: hold[0], holdFrames: hold[1] }),
    // the vanishes' ways in are put on after (`chasedFrom`), none of the blow's
    transitions: [
      ...transitions.filter((t) => !(t.when === "animEnd" && t.to === "idle") && !all.some((c) => c.vanish === t.to)),
      ...(falls ? [{ when: "connected", to: "jump_fall" }] : []),
      { when: "animEnd", to: "jump_fall" },
    ],
  };
}

/** The dash after a body in flight (the common states'): asked where a vanish is, with forward. */
const DASH_CHASE = "dash_chase";

/** A blow's button waiting: what it asks for goes first, if it can, and RB vanishes only once it is gone (owner, 2026-11-27). */
const YIELDS_TO = ["!pressed:attack", "!pressed:smash", "!pressed:blast", "!pressed:strike"];

/** The ways into the vanishes, in the order they are asked, from where he may be and off every chase — that one only once its blow has landed. */
function chasedFrom(states: Record<string, StateDef>, own: string[], all: Chase[]): void {
  // RB alone is the vanish, RB and down its spike; RB and forward the dash after him (owner, 2026-11-30)
  const ways = all.map((c): Transition => ({ when: ["chase", "pressed:boost", ...(c.asks.length === 0 ? ["!held:fwd"] : c.asks), `!chased:${VANISH_LIMIT}`, ...YIELDS_TO], to: c.vanish }));
  // all his flight long (`flown`), not only while a vanish's blow would still reach him: it strikes nothing
  if (states[DASH_CHASE]) ways.push({ when: ["flown:1", "pressed:boost", "held:fwd", ...YIELDS_TO], to: DASH_CHASE });
  for (const name of [...CHASE_FROM, ...own, ...all.map((c) => c.chase)].filter((n) => states[n])) {
    const rest = (states[name].transitions ?? []).filter((t) => !all.some((c) => c.vanish === t.to) && t.to !== DASH_CHASE);
    // off a chase a quick second press is not a second vanish before its blow lands
    const off = all.some((c) => c.chase === name);
    states[name] = { ...states[name], transitions: [...ways.map((w) => (off ? { ...w, when: [...[w.when].flat(), "connected"] } : w)), ...rest] };
  }
}
