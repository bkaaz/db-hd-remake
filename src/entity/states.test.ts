import { readFileSync } from "node:fs";
import { BUFFER_FRAMES, InputBuffer } from "../input/buffer";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  effectsNamed,
  hitFxOf,
  stoppedByContact,
  dipAt,
  spawnsNamed,
  groundSpeed,
  guardStateFor,
  mayTurn,
  reactionFor,
  StateMachine,
  validateStates,
  type AnimInfo,
  type InputSnapshot,
  type StateDef,
  type StatesFile,
} from "./states";

/**
 * The state machine and its validator are pure (no PixiJS, no DOM), so they are
 * verified here in Node rather than by driving a browser — see CLAUDE.md.
 */

const ANIMS = {
  idle: { loop: true },
  walk: { loop: true },
  punch: { loop: false },
  hurt: { loop: false },
};

/** A minimal valid machine: idle ⇄ walk_fwd. */
function machine(): StatesFile {
  return {
    initial: "idle",
    states: {
      idle: {
        anim: "idle",
        vel: [0, 0],
        turn: true,
        transitions: [{ when: "held:fwd", to: "walk_fwd" }],
      },
      walk_fwd: {
        anim: "walk",
        vel: [0.83, 0],
        turn: true,
        transitions: [{ when: "!held:fwd", to: "idle" }],
      },
    },
  };
}

const NONE = {
  fwd: false,
  back: false,
  up: false,
  down: false,
  attack: false,
  guard: false,
  smash: false,
  blast: false,
  strike: false,
  dash: false,
  holding: { attack: false, guard: false, smash: false, blast: false, strike: false, dash: false, charge: false, boost: false },
};
const FWD = { ...NONE, fwd: true };
const ATTACK = { ...NONE, attack: true };
const UP = { ...NONE, up: true };

/** Nothing happened to the entity this frame, and nobody is holding it. */
const QUIET = {
  animEnded: false,
  stunEnded: true,
  falling: false,
  nearGround: false,
  landed: false,
  close: {},
  grab: false,
  hitConfirmed: false,
  /** Full, so a test about triggers is never quietly about affording a move. */
  ki: 100,
  /** Nothing thrown, so a pose waiting on its own projectile is free to end. */
  spawnEnded: true,
  charged: false,
};

describe("validateStates", () => {
  it("accepts a well-formed machine", () => {
    expect(validateStates(machine(), ANIMS)).toEqual({ errors: [], warnings: [] });
  });

  it("accepts a negated trigger", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "!held:back", to: "walk_fwd" }];
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });

  it("reports an animation that does not exist", () => {
    const f = machine();
    f.states.idle.anim = "idel";
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": unknown animation "idel"');
  });

  it("reports a falling animation that does not exist", () => {
    const f = machine();
    f.states.idle.fallAnim = "idel";
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": unknown "fallAnim" "idel"');
  });

  it("reports a blast with no reach or its frames the wrong way round", () => {
    const f = machine();
    f.states.idle.blast = { from: 2, to: 8, reach: 70 };
    expect(validateStates(f, ANIMS).errors).toEqual([]);
    f.states.idle.blast = { from: 9, to: 8, reach: 70 };
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": "blast" needs a reach above 0 and "from" no later than "to"');
    f.states.idle.blast = { from: 2, to: 8, reach: 0 };
    expect(validateStates(f, ANIMS).errors).toHaveLength(1);
  });

  it("reports a transition to a state that does not exist", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "held:fwd", to: "walk_fwrd" }];
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle", transition 0: unknown target state "walk_fwrd"',
    );
  });

  it("reports an unknown trigger", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "pressed:x", to: "walk_fwd" }];
    const { errors } = validateStates(f, ANIMS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/unknown trigger "pressed:x"/);
  });

  it("accepts a `when` of several triggers", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: ["cancelable", "pressed:attack"], to: "walk_fwd" }];
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });

  it("reports an unknown trigger inside a list, not just a lone one", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: ["cancelable", "pressed:x"], to: "walk_fwd" }];
    expect(validateStates(f, ANIMS).errors).toHaveLength(1);
    expect(validateStates(f, ANIMS).errors[0]).toMatch(/unknown trigger "pressed:x"/);
  });

  it("reports an empty list — a transition nothing can fire", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: [], to: "walk_fwd" }];
    expect(validateStates(f, ANIMS).errors).toContain('state "idle", transition 0: no "when" trigger');
  });

  it("reports a missing or unknown initial state", () => {
    const f = machine();
    f.initial = "idl";
    expect(validateStates(f, ANIMS).errors).toContain('initial state "idl" does not exist');
  });

  it("reports a malformed vel", () => {
    const f = machine();
    // Hand-authored JSON is not type-checked, so the runtime shape must be caught.
    (f.states.idle as { vel: unknown }).vel = ["fast", 0];
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": "vel" must be two numbers, e.g. [0.83, 0]',
    );
  });

  it("accepts a launch that keeps an axis", () => {
    const f = machine();
    f.states.idle.launch = [null, -2.4];
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });

  it("reports a malformed launch", () => {
    const f = machine();
    (f.states.idle as { launch: unknown }).launch = ["fast", -2.4];
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": "launch" must be two numbers or nulls, e.g. [null, -2.4]',
    );
  });

  it("reports a rebound that is malformed or not in the air", () => {
    const f = machine();
    const error = 'state "idle": "rebound" needs a share and a min above 0, in an airborne state, e.g. { "share": 0.25, "min": 2 }';
    f.states.idle.rebound = { share: 0.25, min: 2 };
    expect(validateStates(f, ANIMS).errors).toContain(error);
    f.states.idle.airborne = true;
    expect(validateStates(f, ANIMS).errors).not.toContain(error);
    f.states.idle.rebound = { share: 0, min: 2 };
    expect(validateStates(f, ANIMS).errors).toContain(error);
  });

  it("reports a malformed rank", () => {
    const f = machine();
    (f.states.idle as { rank: unknown }).rank = "smash";
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": "rank" must be a number, 0 or more',
    );
  });

  it("reports a malformed hitstun", () => {
    const f = machine();
    (f.states.idle as { hitstun: unknown }).hitstun = "long";
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": "hitstun" must be a number of game frames, 0 or more',
    );
  });

  it("reports a malformed relaunch", () => {
    const f = machine();
    (f.states.idle as { relaunch: unknown }).relaunch = "yes";
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": "relaunch" must be true or false');
  });

  it("warns about a relaunch whose reaction cannot lift anybody", () => {
    // The flag on the wrong half of a pair: it reads as a launcher and behaves
    // like a jab, and nothing says so until a juggle refuses to end.
    const f = machine();
    f.states.hurt = { anim: "hurt", rank: 1, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.relaunch = true;
    f.states.idle.onHit = "hurt";
    expect(validateStates(f, ANIMS).warnings).toContain(
      'state "idle": "relaunch" but its reaction "hurt" neither launches nor has an air version',
    );
  });

  it("stays quiet about a relaunch whose reaction launches", () => {
    const f = machine();
    f.states.knockdown = {
      anim: "hurt",
      rank: 3,
      launch: [null, -6],
      airborne: true,
      transitions: [{ when: "landed", to: "idle" }],
    };
    f.states.idle.relaunch = true;
    f.states.idle.onHit = "knockdown";
    expect(validateStates(f, ANIMS).warnings.filter((w) => w.includes("relaunch"))).toEqual([]);
  });

  it("reports a malformed invulnerable", () => {
    const f = machine();
    (f.states.idle as { invulnerable: unknown }).invulnerable = 1;
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": "invulnerable" must be true or false',
    );
  });

  it("reports an empty machine", () => {
    expect(validateStates({ initial: "idle", states: {} }, ANIMS).errors).toEqual([
      "no states defined",
    ]);
  });

  /** A machine whose flinch has an air version, as goku's does. */
  function withAirReaction(): StatesFile {
    const f = machine();
    f.onGotHit = "hurt";
    f.states.hurt = {
      anim: "hurt",
      ifAirborne: "hurt_air",
      transitions: [{ when: "animEnd", to: "idle" }],
    };
    f.states.hurt_air = {
      anim: "hurt",
      airborne: true,
      transitions: [{ when: "landed", to: "idle" }],
    };
    return f;
  }

  it("reports an ifAirborne that names no state", () => {
    const f = withAirReaction();
    f.states.hurt.ifAirborne = "hurt_ari";
    expect(validateStates(f, ANIMS).errors).toContain('state "hurt": ifAirborne "hurt_ari" is not a state');
  });

  it("warns when the air version is not itself airborne", () => {
    const f = withAirReaction();
    delete f.states.hurt_air.airborne;
    expect(validateStates(f, ANIMS).warnings).toContain(
      'state "hurt": ifAirborne "hurt_air" is not airborne — ' +
        "an entity sent there mid-jump snaps to the ground",
    );
  });

  it("warns when a state can only end by animEnd but its animation loops", () => {
    // The classic authoring slip: forgetting to untick "loop" on an attack.
    const f = machine();
    f.states.punch = { anim: "walk", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).warnings).toContain(
      'state "punch": can never be left — animation "walk" loops, so animEnd never fires',
    );
  });

  it("accepts the same state once its animation stops looping", () => {
    const f = machine();
    f.states.punch = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS)).toEqual({ errors: [], warnings: [] });
  });

  it("stays quiet when every step is covered", () => {
    const covered = { boxes: [{ type: "hurt" }] };
    const withSteps = {
      idle: { loop: true, steps: [covered, covered] },
      walk: { loop: true, steps: [covered] },
    };
    expect(validateStates(machine(), withSteps)).toEqual({ errors: [], warnings: [] });
  });

  it("reports a hitstop that is not a frame count", () => {
    const f = machine();
    f.states.punch = { anim: "punch", hitstop: -1, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "punch": "hitstop" must be a number of game frames, 0 or more',
    );
  });

  it("accepts a hitstop of zero — an attack that deliberately does not pause", () => {
    const f = machine();
    f.states.punch = { anim: "punch", hitstop: 0, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });

  it("reports damage that is not a number", () => {
    const f = machine();
    f.states.punch = { anim: "punch", damage: -3, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "punch": "damage" must be a number, 0 or more',
    );
  });

  it("accepts damage of zero — an attack that only moves the opponent", () => {
    const f = machine();
    f.states.punch = { anim: "punch", damage: 0, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });

  it("reports a state that strikes without saying what it costs", () => {
    // No attribute stands in any more (ADR 0019): a forgotten damage is loud.
    const f = machine();
    const swing = { loop: false, steps: [{ boxes: [{ type: "hit" }] }] };
    f.states.swing = { anim: "swing", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "swing" });
    expect(validateStates(f, { ...ANIMS, swing }).errors).toContain(
      'state "swing": its animation has a hit box, so it needs "damage" — 0 for a blow that only moves',
    );
  });

  it("reports an onRelease state that does not exist, and forces the one that does", () => {
    const f = machine();
    f.onRelease = "leave";
    expect(validateStates(f, ANIMS).errors).toContain('onRelease state "leave" does not exist');
    f.states.leave = { anim: "hurt", transitions: [{ when: "animEnd", to: "idle" }] };
    expect(validateStates(f, ANIMS)).toEqual({ errors: [], warnings: [] });
  });

  it("reports an onGuard state that does not exist", () => {
    const f = machine();
    f.onGuard = "gaurd";
    expect(validateStates(f, ANIMS).errors).toContain('onGuard state "gaurd" does not exist');
  });

  it("reports an onGotHit state that does not exist", () => {
    const f = machine();
    f.onGotHit = "hrut";
    expect(validateStates(f, ANIMS).errors).toContain('onGotHit state "hrut" does not exist');
  });

  it("warns about an onHit reaction this entity does not define", () => {
    // Only a warning: the reaction is looked up on the *defender*, so a name
    // this fighter lacks may still be legitimate. A typo, though, fails
    // silently — the attack connects and nothing visible happens.
    const f = machine();
    f.states.punch = { anim: "punch", onHit: "hrut", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    const { errors, warnings } = validateStates(f, ANIMS);
    expect(errors).toEqual([]);
    expect(warnings).toContain(
      'state "punch": onHit reaction "hrut" is not a state of this entity — fine only if every opponent defines it',
    );
  });

  it.each(["goku", "vegeta"])("keeps the entity we ship, %s, valid", (entity) => {
    // The point of the validator: catch a typo in hand-authored data. Checking
    // the committed states against the committed animations is what makes that
    // guarantee real — warnings are allowed (data is still being authored),
    // errors are not.
    const read = <T>(file: string): T =>
      JSON.parse(
        readFileSync(fileURLToPath(new URL(`../../data/entities/${entity}/${file}`, import.meta.url)), "utf8"),
      ) as T;
    const states = read<StatesFile>("states.json");
    const anims = read<Record<string, AnimInfo>>("animations.json");
    expect(validateStates(states, anims).errors).toEqual([]);
  });
});

/** idle ⇄ walk_fwd, plus an attack reached with the light button. */
function withAttack(when: string | string[] = "pressed:attack"): StatesFile {
  const f = machine();
  f.states.punch = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
  f.states.idle.transitions?.push({ when, to: "punch" });
  return f;
}

describe("StateMachine.pressSpent", () => {
  it("is null when a button was not what caused the change", () => {
    const sm = new StateMachine(machine());
    expect(sm.pressSpent).toBeNull();
    sm.update(FWD, QUIET);
    expect(sm.pressSpent).toBeNull();
  });

  it("names the button a transition consumed, so it cannot fire a second move", () => {
    const sm = new StateMachine(withAttack());
    sm.update(ATTACK, QUIET);
    expect(sm.pressSpent).toBe("attack");
  });

  it("finds the button inside a conjunction", () => {
    const sm = new StateMachine(withAttack(["cancelable", "pressed:attack"]));
    sm.update(ATTACK, { ...QUIET, hitConfirmed: true });
    expect(sm.current).toBe("punch");
    expect(sm.pressSpent).toBe("attack");
  });
});

describe("a transition into the state it leaves, not at its animation's end", () => {
  it("stays, spends its press and lets nothing after it fire: a press asking what rests", () => {
    const f = withAttack();
    f.states.idle.transitions!.unshift({ when: "pressed:attack", to: "idle" });
    const sm = new StateMachine(f);
    expect(sm.update(ATTACK, QUIET)).toBeNull();
    expect(sm.current).toBe("idle");
    expect(sm.pressSpent).toBe("attack");
  });
});

describe("StateMachine.move", () => {
  /** A punch whose second hit it goes on to by itself, and a third asked for. */
  function twoHits(): StatesFile {
    const f = withAttack();
    f.states.punch = { anim: "punch", transitions: [{ when: "animEnd", to: "punch_2" }] };
    f.states.punch_2 = { anim: "punch", transitions: [{ when: "pressed:attack", to: "punch_3" }] };
    f.states.punch_3 = { anim: "punch", transitions: [] };
    return f;
  }

  it("is kept through the states a move goes on to by itself", () => {
    const sm = new StateMachine(twoHits());
    sm.update(ATTACK, QUIET);
    const punch = sm.move;
    sm.update(NONE, { ...QUIET, animEnded: true });
    expect(sm.current).toBe("punch_2");
    expect(sm.move).toBe(punch);
  });

  it("is new where a player asked for the state, or something forced it", () => {
    const sm = new StateMachine(twoHits());
    sm.update(ATTACK, QUIET);
    sm.update(NONE, { ...QUIET, animEnded: true });
    const punch = sm.move;
    sm.update(ATTACK, QUIET);
    expect(sm.current).toBe("punch_3");
    expect(sm.move).not.toBe(punch);
    const third = sm.move;
    sm.force("idle");
    expect(sm.move).not.toBe(third);
  });
});

describe("cancelBy closes the window a chain fires in", () => {
  /** An attack that may only be cancelled in its first three frames. */
  function windowed(): StatesFile {
    const f = withAttack();
    f.states.punch = {
      anim: "punch",
      cancelBy: 3,
      transitions: [
        { when: ["cancelable", "pressed:guard"], to: "kick" },
        { when: "animEnd", to: "idle" },
      ],
    };
    f.states.kick = { anim: "kick", transitions: [] };
    return f;
  }
  const CONNECTED = { ...QUIET, hitConfirmed: true };
  const MEDIUM = { ...NONE, guard: true };

  it("lets the cancel through while the window is open", () => {
    const sm = new StateMachine(windowed());
    sm.update(ATTACK, QUIET); // idle -> punch
    sm.update(MEDIUM, CONNECTED);
    expect(sm.current).toBe("kick");
  });

  it("refuses it afterwards, however long the attack still plays", () => {
    // The whole point: recovery may be long enough to read and to punish
    // without the cancel window growing with it.
    const sm = new StateMachine(windowed());
    sm.update(ATTACK, QUIET);
    for (let i = 0; i < 5; i++) sm.update(NONE, CONNECTED);
    sm.update(MEDIUM, CONNECTED);
    expect(sm.current).toBe("punch");
  });

  it("counts from entering the state, so every attempt gets the same window", () => {
    const sm = new StateMachine(windowed());
    sm.update(ATTACK, QUIET);
    for (let i = 0; i < 9; i++) sm.update(NONE, CONNECTED);
    sm.update(NONE, { ...CONNECTED, animEnded: true }); // punch -> idle
    expect(sm.current).toBe("idle");
    sm.update(ATTACK, QUIET); // idle -> punch again
    sm.update(MEDIUM, CONNECTED);
    expect(sm.current).toBe("kick");
  });

  it("leaves an attack without one cancellable to the end", () => {
    const f = windowed();
    delete f.states.punch.cancelBy;
    const sm = new StateMachine(f);
    sm.update(ATTACK, QUIET);
    for (let i = 0; i < 20; i++) sm.update(NONE, CONNECTED);
    sm.update(MEDIUM, CONNECTED);
    expect(sm.current).toBe("kick");
  });
});

describe("a blow that connected cancels at once; one that missed once its swing is seen whole", () => {
  // punch: 2 frames of wind-up, 2 with a hit box, 6 of recovery; cancelBy 6,
  // so a miss may cancel on frames 5 and 6, a hit from the frame it lands.
  const PUNCH = {
    steps: [
      { dur: 2, boxes: [{ type: "hurt" }] },
      { dur: 2, boxes: [{ type: "hit" }] },
      { dur: 6, boxes: [{ type: "hurt" }] },
    ],
  };
  function chained(): StatesFile {
    const f = withAttack();
    f.states.punch = {
      anim: "punch",
      cancelBy: 6,
      transitions: [
        { when: ["cancelable", "pressed:guard"], to: "kick" },
        { when: "animEnd", to: "idle" },
      ],
    };
    f.states.kick = { anim: "kick", transitions: [] };
    return f;
  }
  const MEDIUM = { ...NONE, guard: true };

  /** Enter the punch, wait `frames` frames, having hit or not, then press. */
  const pressAfter = (frames: number, anims: Record<string, typeof PUNCH> = { punch: PUNCH }, hit = false): string => {
    const sm = new StateMachine(chained(), anims);
    const signals = { ...QUIET, hitConfirmed: hit };
    sm.update(ATTACK, QUIET);
    for (let i = 0; i < frames; i++) sm.update(NONE, signals);
    sm.update(MEDIUM, signals);
    return sm.current;
  };

  it("not while the swing may still connect", () => {
    expect(pressAfter(3)).toBe("punch");
  });

  it("a blow that landed, while its hit box is still out", () => {
    expect(pressAfter(2, undefined, true)).toBe("kick");
  });

  it("a blow of several hits waits out its swing, landed or not, or it would cut off its own hits", () => {
    const f = chained();
    f.states.punch.rehit = 1;
    const press = (frames: number): string => {
      const sm = new StateMachine(f, { punch: PUNCH });
      sm.update(ATTACK, QUIET);
      for (let i = 0; i < frames; i++) sm.update(NONE, { ...QUIET, hitConfirmed: i >= 2 });
      sm.update(MEDIUM, { ...QUIET, hitConfirmed: true });
      return sm.current;
    };
    expect(press(2)).toBe("punch");
    expect(press(4)).toBe("kick");
  });

  it("once the last hit box is gone", () => {
    expect(pressAfter(4)).toBe("kick");
    expect(pressAfter(4, undefined, true)).toBe("kick");
  });

  it("counts from where the swing stood when a state took it over: a charge's level off its ender", () => {
    const after = (frames: number, takenAt: number): string => {
      const sm = new StateMachine(chained(), { punch: PUNCH });
      sm.update(ATTACK, QUIET);
      sm.tookOverAt(takenAt);
      for (let i = 0; i < frames; i++) sm.update(NONE, QUIET);
      sm.update(MEDIUM, QUIET);
      return sm.current;
    };
    // two frames of the wind-up played before: open two frames sooner, and shut as much sooner
    expect([after(2, 0), after(2, 2)]).toEqual(["punch", "kick"]);
    expect([after(5, 0), after(5, 2)]).toEqual(["kick", "punch"]);
  });

  it("keeps a press made early in the swing until the window opens: each press is one more blow", () => {
    const sm = new StateMachine(chained(), { punch: PUNCH });
    sm.update(ATTACK, QUIET);
    sm.update(MEDIUM, QUIET); // frame 1: pressed during the wind-up, once
    sm.update(NONE, QUIET); // frame 2
    expect(sm.current).toBe("punch");
    sm.update(NONE, { ...QUIET, hitConfirmed: true }); // frame 3: it lands
    expect(sm.current).toBe("kick");
  });

  it("hands a kept press the blow taken did not use on to the next, there to cancel into its own blow", () => {
    const f = chained();
    f.states.punch.transitions = [
      { when: ["cancelable", "pressed:guard"], to: "kick" },
      { when: ["cancelable", "pressed:smash"], to: "slam" },
      { when: "animEnd", to: "idle" },
    ];
    f.states.kick = { anim: "kick", cancelBy: 6, transitions: [{ when: ["cancelable", "pressed:smash"], to: "slam" }] };
    f.states.slam = { anim: "slam", transitions: [] };
    const sm = new StateMachine(f, { punch: PUNCH });
    const hit = { ...QUIET, hitConfirmed: true };
    sm.update(ATTACK, QUIET);
    sm.update(MEDIUM, QUIET); // the next blow, pressed during the wind-up
    sm.update({ ...NONE, smash: true }, QUIET); // and the one after, before the first is taken
    expect(sm.current).toBe("punch");
    sm.update(NONE, hit); // it lands: the first kept press wins
    expect(sm.current).toBe("kick");
    sm.update(NONE, hit); // the second, handed on, with no press of its own
    expect(sm.current).toBe("slam");
  });

  it("hands a press on one state only: one the next did not use either is gone", () => {
    const f = chained();
    f.states.punch.transitions = [
      { when: ["cancelable", "pressed:guard"], to: "kick" },
      { when: ["cancelable", "pressed:smash"], to: "slam" },
      { when: "animEnd", to: "idle" },
    ];
    f.states.kick = { anim: "kick", cancelBy: 6, transitions: [{ when: ["cancelable", "pressed:attack"], to: "jab" }] };
    f.states.jab = { anim: "jab", cancelBy: 6, transitions: [{ when: ["cancelable", "pressed:smash"], to: "slam" }] };
    f.states.slam = { anim: "slam", transitions: [] };
    const sm = new StateMachine(f, { punch: PUNCH });
    const hit = { ...QUIET, hitConfirmed: true };
    sm.update(ATTACK, QUIET);
    sm.update(MEDIUM, QUIET);
    sm.update({ ...NONE, smash: true }, QUIET);
    for (let i = 0; i < 3; i++) sm.update(NONE, hit);
    expect(sm.current).toBe("kick");
    sm.update(ATTACK, hit); // the kick goes on to a jab: the smash, handed on once, is not handed again
    expect(sm.current).toBe("jab");
    sm.update(NONE, hit);
    expect(sm.current).toBe("jab");
  });

  it("keeps nothing when nothing was pressed", () => {
    const sm = new StateMachine(chained(), { punch: PUNCH });
    sm.update(ATTACK, QUIET);
    for (let i = 0; i < 6; i++) sm.update(NONE, { ...QUIET, hitConfirmed: true });
    expect(sm.current).toBe("punch");
  });

  it("up to cancelBy, and no longer", () => {
    expect(pressAfter(5)).toBe("kick");
    expect(pressAfter(6)).toBe("punch");
    expect(pressAfter(6, undefined, true)).toBe("punch");
  });

  it("keeps a miss its one frame where the window closed before the swing ended: a string at nothing goes on", () => {
    const narrowed = (frames: number, hit: boolean): string => {
      const f = chained();
      f.states.punch.cancelBy = 3;
      const sm = new StateMachine(f, { punch: PUNCH });
      sm.update(ATTACK, QUIET);
      sm.update(MEDIUM, QUIET); // pressed early, kept
      for (let i = 1; i < frames; i++) sm.update(NONE, { ...QUIET, hitConfirmed: hit && i >= 2 });
      return sm.current;
    };
    // a miss: nothing until the hit box is gone (frame 5), then the kept press
    expect(narrowed(4, false)).toBe("punch");
    expect(narrowed(5, false)).toBe("kick");
    // a hit on frame 3 cancels there, inside its narrowed window
    expect(narrowed(3, true)).toBe("kick");
  });

  it("never when the machine does not know the animation", () => {
    expect(pressAfter(4, {})).toBe("punch");
  });
});

describe("a `when` of several triggers needs all of them", () => {
  const CHAIN = ["cancelable", "pressed:attack"];

  it("fires when both hold", () => {
    const sm = new StateMachine(withAttack(CHAIN));
    sm.update(ATTACK, { ...QUIET, hitConfirmed: true });
    expect(sm.current).toBe("punch");
  });

  it("does not fire on the button alone, while the swing may still connect", () => {
    const sm = new StateMachine(withAttack(CHAIN));
    sm.update(ATTACK, QUIET);
    expect(sm.current).toBe("idle");
  });

  it("does not fire on the confirm alone — the player still has to ask", () => {
    const sm = new StateMachine(withAttack(CHAIN));
    sm.update(NONE, { ...QUIET, hitConfirmed: true });
    expect(sm.current).toBe("idle");
  });

  it("still honours a negation inside the list", () => {
    // `back` rather than `fwd`: idle already leaves on held:fwd, and the first
    // matching transition wins, so testing against it would prove nothing.
    const sm = new StateMachine(withAttack(["!held:back", "pressed:attack"]));
    sm.update({ ...ATTACK, back: true }, QUIET);
    expect(sm.current).toBe("idle");
    sm.update(ATTACK, QUIET);
    expect(sm.current).toBe("punch");
  });
});

describe("startedBySideKi", () => {
  it("is forward or back + Ki's way in, not down + Ki's, the ultimate", () => {
    const by = (dir: "fwd" | "back" | "down") => {
      // first, ahead of idle's own walks
      const f = withAttack();
      f.states.idle.transitions = [{ when: [`held:${dir}`, "pressed:blast"], to: "punch" }, ...(f.states.idle.transitions ?? [])];
      const sm = new StateMachine(f);
      sm.update({ ...NONE, [dir]: true, blast: true }, QUIET);
      return [sm.current, sm.startedBySideKi];
    };
    expect(by("fwd")).toEqual(["punch", true]);
    expect(by("back")).toEqual(["punch", true]);
    expect(by("down")).toEqual(["punch", false]);
  });
});

describe("inUltimate", () => {
  const begun = (dir: "fwd" | "back" | "down") => {
    const f = withAttack();
    f.states.punch.transitions = [{ when: "frames:1", to: "punch_2" }];
    f.states.punch_2 = { anim: "punch", transitions: [] };
    f.states.idle.transitions = [{ when: [`held:${dir}`, "pressed:blast"], to: "punch" }, ...(f.states.idle.transitions ?? [])];
    const sm = new StateMachine(f);
    sm.update({ ...NONE, [dir]: true, blast: true }, QUIET);
    return sm;
  };

  it("is down + Ki's move, kept through the states it goes on in by itself", () => {
    const sm = begun("down");
    expect([sm.current, sm.inUltimate]).toEqual(["punch", true]);
    sm.update(NONE, { ...QUIET, framesIn: 1 });
    expect([sm.current, sm.inUltimate]).toEqual(["punch_2", true]);
  });

  it("is not forward or back + Ki's, and ends where something forces a state", () => {
    expect(begun("fwd").inUltimate).toBe(false);
    expect(begun("back").inUltimate).toBe(false);
    const sm = begun("down");
    sm.force("idle");
    expect(sm.inUltimate).toBe(false);
  });
});

describe("resting:<name>", () => {
  it("holds back only the attack rested after: the same again waits, any other goes at once", () => {
    const at = (restingFrom: string | undefined) => {
      const sm = new StateMachine(withAttack(["pressed:attack", "!resting:rush"]));
      sm.update(ATTACK, { ...QUIET, restingFrom });
      return sm.current;
    };
    expect(at("rush")).toBe("idle");
    expect(at("smash")).toBe("punch");
    expect(at(undefined)).toBe("punch");
  });
});

describe("health:N", () => {
  it("fires at N health or less, never above — an ultimate's red bar", () => {
    const at = (health: number) => {
      const sm = new StateMachine(withAttack(["health:80", "pressed:attack"]));
      sm.update(ATTACK, { ...QUIET, health });
      return sm.current;
    };
    expect(at(80)).toBe("punch");
    expect(at(81)).toBe("idle");
  });
});

describe("setFrame", () => {
  it("moves a state's clock on, as a handler sets its move's frame, and frames:N follows it", () => {
    const sm = new StateMachine(withAttack("frames:454"));
    sm.update(NONE, QUIET);
    expect(sm.current).toBe("idle");
    sm.setFrame(454);
    sm.update(NONE, QUIET);
    expect(sm.current).toBe("punch");
  });

  it("holds it still when set to the frame it is on, update after update", () => {
    const sm = new StateMachine(withAttack("frames:3"));
    for (let i = 0; i < 10; i++) {
      sm.setFrame(1);
      sm.update(NONE, QUIET);
    }
    expect(sm.current).toBe("idle");
  });
});

describe("connected", () => {
  it("fires on a spent blow even past the cancel window, where cancelable does not", () => {
    // a window already closed: the swing connects on its second frame
    const closed = (when: string): StatesFile => {
      const f = withAttack(when);
      f.states.idle.cancelBy = 0;
      return f;
    };
    const connected = new StateMachine(closed("connected"));
    const cancelable = new StateMachine(closed("cancelable"));
    for (const sm of [connected, cancelable]) {
      sm.update(NONE, QUIET);
      sm.update(NONE, { ...QUIET, hitConfirmed: true });
    }
    expect(connected.current).toBe("punch");
    expect(cancelable.current).toBe("idle");
  });

  it("does not fire on a swing that has not landed", () => {
    const sm = new StateMachine(withAttack("connected"));
    sm.update(NONE, QUIET);
    expect(sm.current).toBe("idle");
  });
});

describe("blocked", () => {
  it("fires on a block and not on a hit, which only `connected` sees", () => {
    const blocked = new StateMachine(withAttack("blocked"));
    blocked.update(NONE, { ...QUIET, hitConfirmed: true });
    expect(blocked.current).toBe("idle");
    blocked.update(NONE, { ...QUIET, hitConfirmed: true, blocked: true });
    expect(blocked.current).not.toBe("idle");
  });
});

describe("a reaction leaves on the blow's clock, not on the pose", () => {
  /** A flinch whose only way out is the hitstun running out. */
  function stunned(): StatesFile {
    const f = machine();
    f.states.hurt = { anim: "hurt", rank: 1, transitions: [{ when: "stunEnd", to: "idle" }] };
    return f;
  }

  it("holds while the blow still has frames left", () => {
    const sm = new StateMachine(stunned());
    sm.force("hurt");
    expect(sm.update(NONE, { ...QUIET, stunEnded: false })).toBeNull();
    expect(sm.current).toBe("hurt");
  });

  it("lets go the frame it runs out", () => {
    const sm = new StateMachine(stunned());
    sm.force("hurt");
    sm.update(NONE, { ...QUIET, stunEnded: false });
    expect(sm.update(NONE, { ...QUIET, stunEnded: true })).toBe("idle");
  });

  it("does not care that the animation ended first", () => {
    // The whole point: a pose that runs out early holds its last frame, and a
    // long one is cut off. Either way the number decides.
    const sm = new StateMachine(stunned());
    sm.force("hurt");
    expect(sm.update(NONE, { ...QUIET, stunEnded: false, animEnded: true })).toBeNull();
    expect(sm.current).toBe("hurt");
  });
});

describe("the shipped knockdowns", () => {
  const { states } = JSON.parse(readFileSync("data/entities/goku/states.json", "utf8")) as StatesFile;

  it("rank alike, so a reel never refuses the high one: Rolling Thunder's last blow", () => {
    expect(states.reel_high.rank).toBe(states.reel_down.rank);
    expect(states.reel_high.rank).toBeGreaterThanOrEqual(states.reel_halt.rank ?? 0);
  });

  it("takes a blow on a body S3 sent up as any body in the air: a rush blow juggles him, not lifts him again", () => {
    // the cartridge's high knockdown sent every blow back into itself (`ifHitAgain`), each one a lift
    for (const reeling of ["reel_high", "high_fall"]) {
      expect(states[reeling].ifHitAgain).toBeUndefined();
      expect(reactionFor("hurt_chain", { initial: "idle", states }, states[reeling])).toBe("juggle");
    }
  });
});

describe("within:N", () => {
  const near = { initial: "idle", states: { idle: { anim: "idle", transitions: [{ when: "within:80", to: "leap" }] }, leap: { anim: "idle" } } };

  it("asks the distance alone, where grab:N asks for a body that can be held", () => {
    expect(new StateMachine(near as never).update(NONE, { ...QUIET, distance: 80 })).toBeNull();
    expect(new StateMachine(near as never).update(NONE, { ...QUIET, distance: 79 })).toBe("leap");
    expect(new StateMachine(near as never).update(NONE, QUIET)).toBeNull();
  });
});

describe("grab:N", () => {
  const near = { initial: "idle", states: { idle: { anim: "idle", transitions: [{ when: "grab:64", to: "seize" }] }, seize: { anim: "hurt" } } };

  it("fires within its own range of an opponent who could be taken hold of", () => {
    expect(validateStates(near as never, ANIMS).errors).toEqual([]);
    expect(new StateMachine(near as never).update(NONE, { ...QUIET, grabbable: 70 })).toBeNull();
    expect(new StateMachine(near as never).update(NONE, QUIET)).toBeNull();
    expect(new StateMachine(near as never).update(NONE, { ...QUIET, grabbable: 50 })).toBe("seize");
  });
});

describe("freed", () => {
  const waiting = {
    initial: "aim",
    states: { aim: { anim: "idle", transitions: [{ when: "freed", to: "fire" }] }, fire: { anim: "hurt" } },
  };

  it("holds until the opponent frees it, then goes on", () => {
    const sm = new StateMachine(waiting as never);
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(NONE, { ...QUIET, freed: true })).toBe("fire");
  });

  it("takes a frame of the state for frees, 1 or more", () => {
    const refused = (frees: unknown) =>
      validateStates({ initial: "idle", states: { idle: { anim: "idle", frees } } } as never, ANIMS).errors.some((e: string) =>
        e.includes('"frees"'),
      );
    expect(refused(9)).toBe(false);
    expect(refused(0)).toBe(true);
    expect(refused(1.5)).toBe(true);
  });
});

describe("a shot of his move landed", () => {
  it("leaves the charge where the ball at his hands struck, before any way on to the shot", () => {
    const sm = new StateMachine({
      initial: "charge",
      states: {
        charge: { anim: "idle", transitions: [{ when: "shotLanded", to: "after" }, { when: "frames:1", to: "shot" }] },
        after: { anim: "idle" },
        shot: { anim: "idle" },
      },
    } as never);
    expect(sm.update(NONE, { ...QUIET, shotLanded: true })).toBe("after");
  });
});

describe("a finale's news", () => {
  const waiting = {
    initial: "drop",
    states: {
      drop: { anim: "idle", transitions: [{ when: "ballLanded", to: "blast" }] },
      blast: { anim: "idle", transitions: [{ when: "finaleDone", to: "throw" }] },
      throw: { anim: "hurt", throwsFoe: { frame: 8, damage: 150, reaction: "hurt", vel: [-2.5, -5] } },
      hurt: { anim: "hurt" },
    },
  };

  it("waits for the ball to land, then for the finale to end", () => {
    const sm = new StateMachine(waiting as never);
    expect(sm.update(NONE, { ...QUIET, finaleDone: true })).toBeNull();
    expect(sm.update(NONE, { ...QUIET, ballLanded: true })).toBe("blast");
    expect(sm.update(NONE, { ...QUIET, ballLanded: true })).toBeNull();
    expect(sm.update(NONE, { ...QUIET, finaleDone: true })).toBe("throw");
  });

  it("refuses a throwsFoe into a reaction the file does not have", () => {
    const bad = JSON.parse(JSON.stringify(waiting));
    bad.states.throw.throwsFoe.reaction = "nowhere";
    expect(validateStates(waiting as never, ANIMS).errors.filter((e: string) => e.includes("throwsFoe"))).toEqual([]);
    expect(validateStates(bad, ANIMS).errors.some((e: string) => e.includes('"nowhere"'))).toBe(true);
  });
});

describe("pushless", () => {
  const file = (pushless: unknown) => ({ initial: "idle", states: { idle: { anim: "idle", pushless } } });

  it("takes true or false and refuses anything else", () => {
    const refused = (v: unknown) => validateStates(file(v) as never, ANIMS).errors.some((e: string) => e.includes('"pushless"'));
    expect(refused(true)).toBe(false);
    expect(refused(false)).toBe(false);
    expect(refused("yes")).toBe(true);
  });
});

describe("an airborne state has to notice the ground", () => {
  const flying = {
    initial: "idle",
    states: {
      idle: { anim: "idle", transitions: [{ when: "held:up", to: "thrown" }] },
      thrown: { anim: "hurt", airborne: true, transitions: [{ when: "animEnd", to: "idle" }] },
    },
  };

  it("is satisfied by a bolt that bursts on the floor, which needs a burst to leave", () => {
    const bolt = JSON.parse(JSON.stringify(flying));
    bolt.states.thrown.burstsAbove = 16;
    expect(validateStates(bolt, ANIMS).errors.some((e: string) => e.includes('"burstsAbove"'))).toBe(true);
    const rewritten = JSON.parse(JSON.stringify(bolt));
    rewritten.states.thrown.landsAs = ["floor"];
    expect(validateStates(rewritten, ANIMS).errors.filter((e: string) => e.includes('"burstsAbove"'))).toEqual([]);
    bolt.states.thrown.burstsInto = "burst_s";
    const { errors } = validateStates(bolt, ANIMS);
    expect(errors.filter((e: string) => e.includes('"burstsAbove"'))).toEqual([]);
  });
});

describe("reactionFor", () => {
  /** A defender whose flinch has an air version and whose stagger has none. */
  function defender(): StatesFile {
    return {
      initial: "idle",
      onGotHit: "hurt",
      states: {
        hurt: { anim: "hurt", rank: 1, ifAirborne: "hurt_air" },
        hurt_air: { anim: "hurt", rank: 1, airborne: true },
        hurt_heavy: { anim: "hurt", rank: 2 },
        knockdown: { anim: "hurt", rank: 3, airborne: true },
        downed: { anim: "hurt", rank: 4 },
      },
    };
  }
  const STANDING = undefined;
  const IN_AIR: StateDef = { anim: "jump", airborne: true };
  const in_ = (name: string): StateDef => defender().states[name];

  it("takes the attack's reaction over the defender's default", () => {
    // The blow outranks the body: a heavy attack staggers someone whose own
    // default is a flinch.
    expect(reactionFor("hurt_heavy", defender(), STANDING)).toBe("hurt_heavy");
  });

  it("falls back to the defender's default when the attack names nothing", () => {
    expect(reactionFor(undefined, defender(), STANDING)).toBe("hurt");
  });

  it("is undefined when neither side says anything", () => {
    expect(reactionFor(undefined, { initial: "idle", states: {} }, STANDING)).toBeUndefined();
  });

  it("redirects an airborne defender to the reaction's air version", () => {
    expect(reactionFor(undefined, defender(), IN_AIR)).toBe("hurt_air");
  });

  it("redirects a body in the air whose state is no airborne one: a jump's take-off", () => {
    expect(reactionFor(undefined, defender(), STANDING, true)).toBe("hurt_air");
  });

  it("leaves a grounded defender on the ground reaction", () => {
    expect(reactionFor(undefined, defender(), STANDING)).toBe("hurt");
  });

  it("keeps the ground reaction when it has no air version", () => {
    // The old behaviour, and all a fighter without air reactions can be given.
    expect(reactionFor("hurt_heavy", defender(), IN_AIR)).toBe("hurt_heavy");
  });

  it("redirects the attack's reaction, not only the defender's default", () => {
    expect(reactionFor("hurt", defender(), IN_AIR)).toBe("hurt_air");
  });

  it("does not follow a second hop", () => {
    // hurt_air would have to name its own ifAirborne to chain, and a redirect
    // that chains is a loop waiting to be authored.
    const f = defender();
    f.states.hurt_air = { anim: "hurt", rank: 1, airborne: true, ifAirborne: "hurt" };
    expect(reactionFor(undefined, f, IN_AIR)).toBe("hurt_air");
  });

  describe("severity has the last word", () => {
    it("lets a harder blow take over a lighter reaction", () => {
      expect(reactionFor("hurt_heavy", defender(), in_("hurt"))).toBe("hurt_heavy");
    });

    it("lets an equal blow re-enter — that is what a combo is", () => {
      expect(reactionFor("hurt", defender(), in_("hurt"))).toBe("hurt");
    });

    it("refuses to rescue someone already being knocked down", () => {
      // The blow still lands and still hurts; it just does not interrupt, so
      // the victim keeps falling on the arc they were already on.
      expect(reactionFor("hurt", defender(), in_("knockdown"))).toBeUndefined();
    });

    it("refuses to stand a floored fighter back up", () => {
      expect(reactionFor("hurt_heavy", defender(), in_("downed"))).toBeUndefined();
    });

    it("compares the air version's rank, not the ground one's", () => {
      // A jab at someone mid-knockdown resolves to hurt_air, which ranks 1
      // against the knockdown's 3 — the redirect happens first, the rank check
      // second.
      expect(reactionFor("hurt", defender(), { anim: "x", rank: 3, airborne: true })).toBeUndefined();
    });

    it("treats a missing rank as zero, so any reaction beats standing there", () => {
      expect(reactionFor("hurt", defender(), { anim: "idle" })).toBe("hurt");
    });
  });
});

describe("StateMachine", () => {
  it("starts in the initial state", () => {
    expect(new StateMachine(machine()).current).toBe("idle");
  });

  it("falls back to the first state when initial is unknown", () => {
    const f = machine();
    f.initial = "nope";
    expect(new StateMachine(f).current).toBe("idle");
  });

  it("walks forward while the input is held and returns to idle on release", () => {
    const sm = new StateMachine(machine());
    expect(sm.update(FWD, QUIET)).toBe("walk_fwd");
    expect(sm.update(FWD, QUIET)).toBeNull(); // already there — no repeated change
    expect(sm.update(NONE, QUIET)).toBe("idle");
  });

  it("exposes the current state's data", () => {
    const sm = new StateMachine(machine());
    sm.update(FWD, QUIET);
    expect(sm.def.anim).toBe("walk");
    expect(sm.def.vel).toEqual([0.83, 0]);
  });

  it("takes at most one transition per frame", () => {
    const f: StatesFile = {
      initial: "a",
      states: {
        a: { anim: "idle", transitions: [{ when: "held:fwd", to: "b" }] },
        b: { anim: "idle", transitions: [{ when: "held:fwd", to: "c" }] },
        c: { anim: "idle" },
      },
    };
    const sm = new StateMachine(f);
    sm.update(FWD, QUIET);
    expect(sm.current).toBe("b"); // not "c", even though b's trigger also fires
  });

  it("lets the first matching transition win", () => {
    const f = machine();
    f.states.idle.transitions = [
      { when: "held:fwd", to: "walk_fwd" },
      { when: "held:fwd", to: "idle" },
    ];
    const sm = new StateMachine(f);
    sm.update(FWD, QUIET);
    expect(sm.current).toBe("walk_fwd");
  });

  it("ignores a transition whose target does not exist", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "held:fwd", to: "ghost" }];
    const sm = new StateMachine(f);
    expect(sm.update(FWD, QUIET)).toBeNull();
    expect(sm.current).toBe("idle");
  });

  it("enters an attack on the button edge, not while it is held", () => {
    const f = machine();
    f.states.punch = { anim: "idle", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions = [{ when: "pressed:attack", to: "punch" }];
    const sm = new StateMachine(f);
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(ATTACK, QUIET)).toBe("punch");
  });

  it("force() enters a state regardless of transitions", () => {
    const f = machine();
    f.states.hurt = { anim: "idle" };
    const sm = new StateMachine(f);
    expect(sm.force("hurt")).toBe(true);
    expect(sm.current).toBe("hurt");
    expect(sm.force("ghost")).toBe(false);
    expect(sm.current).toBe("hurt");
  });

  it("jumps on up, and the direction comes from the state you are in", () => {
    // No compound triggers: holding forward already puts you in walk_fwd, and
    // that state is what turns "up" into a forward jump.
    const f = machine();
    f.states.jump_up = { anim: "idle", transitions: [{ when: "landed", to: "idle" }] };
    f.states.jump_fwd = { anim: "idle", transitions: [{ when: "landed", to: "idle" }] };
    f.states.idle.transitions = [
      { when: "held:fwd", to: "walk_fwd" },
      { when: "held:up", to: "jump_up" },
    ];
    f.states.walk_fwd.transitions = [
      { when: "held:up", to: "jump_fwd" },
      { when: "!held:fwd", to: "idle" },
    ];

    const neutral = new StateMachine(f);
    expect(neutral.update(UP, QUIET)).toBe("jump_up");

    const forward = new StateMachine(f);
    expect(forward.update({ ...UP, fwd: true }, QUIET)).toBe("walk_fwd");
    expect(forward.update({ ...UP, fwd: true }, QUIET)).toBe("jump_fwd");
  });

  it("leaves an airborne state on landing, not before", () => {
    const f = machine();
    f.states.jump_up = { anim: "idle", airborne: true, transitions: [{ when: "landed", to: "idle" }] };
    f.states.idle.transitions = [{ when: "held:up", to: "jump_up" }];
    const sm = new StateMachine(f);
    sm.update(UP, QUIET);
    expect(sm.current).toBe("jump_up");
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(NONE, { ...QUIET, landed: true })).toBe("idle");
  });

  it("switches to the falling pose at the apex, not when the rise animation ends", () => {
    // The rise animation is shorter than the climb, so animEnd would fire while
    // still going up. `falling` is the arc's own signal.
    const f = machine();
    f.states.jump_up = {
      anim: "idle",
      airborne: true,
      transitions: [{ when: "falling", to: "fall" }],
    };
    f.states.fall = { anim: "idle", airborne: true, transitions: [{ when: "landed", to: "idle" }] };
    const sm = new StateMachine(f);
    sm.force("jump_up");
    expect(sm.update(NONE, { ...QUIET, animEnded: true })).toBeNull(); // still rising
    expect(sm.update(NONE, { ...QUIET, falling: true })).toBe("fall");
  });

  it("starts the landing pose before touchdown, not after it", () => {
    // The landing animation is only worth playing if it is visible: nearGround
    // fires on the way down, so it finishes as the feet arrive.
    const f = machine();
    f.states.jump_up = {
      anim: "idle",
      airborne: true,
      transitions: [
        { when: "nearGround", to: "land" },
        { when: "landed", to: "land" },
      ],
    };
    f.states.land = { anim: "idle", airborne: true, transitions: [{ when: "landed", to: "idle" }] };
    const sm = new StateMachine(f);
    sm.force("jump_up");
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(NONE, { ...QUIET, nearGround: true })).toBe("land");
    expect(sm.update(NONE, { ...QUIET, nearGround: true })).toBeNull();
    expect(sm.update(NONE, { ...QUIET, landed: true })).toBe("idle");
  });

  it("picks the close version of a button only with the opponent in range", () => {
    // The original's close Y: the same press, a different move by distance.
    const f = machine();
    f.states.idle.transitions = [
      { when: ["pressed:attack", "close:attack"], to: "punch_close" },
      { when: "pressed:attack", to: "punch" },
    ];
    f.states.punch = { anim: "punch", damage: 1, transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.punch_close = { anim: "punch", damage: 1, transitions: [{ when: "animEnd", to: "idle" }] };
    expect(new StateMachine(f).update(ATTACK, QUIET)).toBe("punch");
    // Another button's range says nothing about this one.
    expect(new StateMachine(f).update(ATTACK, { ...QUIET, close: { smash: true } })).toBe("punch");
    expect(new StateMachine(f).update(ATTACK, { ...QUIET, close: { attack: true } })).toBe("punch_close");
  });

  it("changes the forward speed at the frames velAt names, vel before the first", () => {
    const kick = { anim: "punch", vel: [0.5, 0] as [number, number], velAt: [[4, 2.375], [8, 1.25]] as [number, number][] };
    expect([0, 3, 4, 7, 8, 30].map((f) => groundSpeed(kick, f))).toEqual([0.5, 0.5, 2.375, 2.375, 1.25, 1.25]);
    expect(groundSpeed({ anim: "idle" }, 5)).toBe(0);
  });

  it("refuses a velAt whose frames do not rise", () => {
    const f = machine();
    f.states.punch = { anim: "punch", damage: 1, velAt: [[8, 1], [4, 2]], transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:attack", to: "punch" });
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"velAt"'))).toBe(true);
  });

  describe("a charge: frames:N and released:<button>", () => {
    // The charged Kamehameha: let go early and it fires small, but not before
    // frame 20; held through, it carries on charging.
    const HOLD = { ...NONE, holding: { ...NONE.holding, blast: true } };
    function charge() {
      const f = machine();
      f.states.charge = {
        anim: "idle",
        transitions: [
          { when: ["frames:20", "released:blast"], to: "small" },
          { when: "frames:20", to: "more" },
        ],
      };
      f.states.small = { anim: "idle", transitions: [{ when: "animEnd", to: "idle" }] };
      f.states.more = { anim: "idle", transitions: [{ when: "animEnd", to: "idle" }] };
      const sm = new StateMachine(f);
      sm.force("charge");
      return sm;
    }
    const run = (sm: StateMachine, inputs: (typeof NONE)[]) => inputs.map((i) => sm.update(i, QUIET)).filter(Boolean);

    it("waits for the frame, then goes where the release says", () => {
      const sm = charge();
      expect(run(sm, [...Array(5).fill(HOLD), ...Array(14).fill(NONE)])).toEqual([]);
      expect(sm.update(NONE, QUIET)).toBe("small");
    });

    it("keeps a release once made, even pressed again", () => {
      const sm = charge();
      expect(run(sm, [HOLD, NONE, ...Array(18).fill(HOLD)])).toEqual(["small"]);
    });

    it("carries on when held through", () => {
      expect(run(charge(), Array(20).fill(HOLD))).toEqual(["more"]);
    });

    it("forgets a release when the state changes", () => {
      const sm = charge();
      run(sm, [NONE]);
      sm.force("charge");
      expect(run(sm, Array(20).fill(HOLD))).toEqual(["more"]);
    });
  });

  it("refuses a turnsBy that is no state", () => {
    const f = machine();
    f.states.idle.turnsBy = "nowhere";
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"turnsBy"'))).toBe(true);
    f.states.idle.turnsBy = "walk_fwd";
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"turnsBy"'))).toBe(false);
  });

  it("refuses a holdFrames with no holdStep to end, or not a whole number", () => {
    const f = machine();
    const anims = { ...ANIMS, pose: { loop: false, steps: [{}, {}] } } as Record<string, AnimInfo>;
    f.states.fire = { anim: "pose", holdFrames: 10, transitions: [{ when: "animEnd", to: "idle" }] };
    expect(validateStates(f, anims).errors.some((e) => e.includes('"holdFrames"'))).toBe(true);
    f.states.fire.holdStep = 1;
    f.states.fire.holdFrames = 2.5;
    expect(validateStates(f, anims).errors.some((e) => e.includes('"holdFrames"'))).toBe(true);
    f.states.fire.holdFrames = 10;
    expect(validateStates(f, anims).errors.some((e) => e.includes('"holdFrames"'))).toBe(false);
  });

  it("refuses a further bolt with no place, and a lift without its numbers", () => {
    const f = machine();
    f.states.idle.fires = { spawn: "ball", at: [0, 0], also: [{ at: [1] as unknown as [number, number] }] };
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"fires.also"'))).toBe(true);
    f.states.idle.fires.also = [{ at: [1, 2] }];
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"fires.also"'))).toBe(false);
    f.states.idle.grab = { at: {}, launch: { frame: 1, damage: 1, reaction: "hurt", vel: [0, 0] }, lift: { from: 1, px: 0 } };
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"grab.lift"'))).toBe(true);
    f.states.idle.grab.lift = { from: 1, px: 40 };
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('"grab.lift"'))).toBe(false);
  });

  it("refuses a holdStep its animation does not have", () => {
    const f = machine();
    const anims = { ...ANIMS, pose: { loop: false, steps: [{}, {}] } };
    f.states.fire = { anim: "pose", holdStep: 2, transitions: [{ when: "spawnEnd", to: "idle" }] };
    f.states.idle.transitions?.push({ when: "pressed:blast", to: "fire" });
    expect(validateStates(f, anims).errors.some((e) => e.includes('"holdStep"'))).toBe(true);
    f.states.fire.holdStep = 1;
    expect(validateStates(f, anims).errors.some((e) => e.includes('"holdStep"'))).toBe(false);
  });

  it("carries a launch impulse on the state that starts the jump", () => {
    const f = machine();
    f.states.jump_fwd = { anim: "idle", launch: [2.3, -6.5], airborne: true };
    const sm = new StateMachine(f);
    sm.force("jump_fwd");
    expect(sm.def.launch).toEqual([2.3, -6.5]);
    expect(sm.def.airborne).toBe(true);
    // The airborne state it continues into has no launch, so nothing re-fires.
    expect(machine().states.idle.launch).toBeUndefined();
  });

  it("fires animEnd only when the animation has ended", () => {
    const f: StatesFile = {
      initial: "punch",
      states: {
        punch: { anim: "idle", transitions: [{ when: "animEnd", to: "idle" }] },
        idle: { anim: "idle" },
      },
    };
    const sm = new StateMachine(f);
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(NONE, { ...QUIET, animEnded: true })).toBe("idle");
  });
});

describe("a state that costs ki", () => {
  /** Idle, one button, and a special behind it that has to be paid for. */
  const machine = (cost: number): StatesFile => ({
    initial: "idle",
    states: {
      idle: {
        anim: "idle",
        transitions: [
          { when: "pressed:blast", to: "blast" },
          { when: "pressed:attack", to: "punch" },
        ],
      },
      blast: { anim: "blast", cost },
      punch: { anim: "punch" },
    },
  });
  const SPECIAL = { ...NONE, blast: true };

  it("comes out when the meter covers it", () => {
    const sm = new StateMachine(machine(10));
    sm.update(SPECIAL, { ...QUIET, ki: 10 });
    expect(sm.current).toBe("blast");
  });

  it("does not come out at all when it does not", () => {
    const sm = new StateMachine(machine(10));
    sm.update(SPECIAL, { ...QUIET, ki: 9 });
    expect(sm.current).toBe("idle");
  });

  it("leaves the rest of the frame's transitions their turn", () => {
    const sm = new StateMachine(machine(10));
    // Both buttons in one frame: the special is unaffordable, so the punch —
    // listed after it — must still be allowed to fire.
    sm.update({ ...SPECIAL, attack: true }, { ...QUIET, ki: 0 });
    expect(sm.current).toBe("punch");
  });
});

describe("dipAt", () => {
  const dips: [number, number][] = [[38, 2], [40, 0], [43, -4], [48, 0]];

  it("is the last entry's offset up to `frame`, and nothing before the first", () => {
    expect([37, 38, 39, 40, 43, 47, 48, 90].map((frame) => dipAt(dips, frame))).toEqual([0, 2, 2, 0, -4, -4, 0, 0]);
  });

  it("is nothing for a state without one", () => {
    expect(dipAt(undefined, 40)).toBe(0);
  });
});

describe("stoppedByContact", () => {
  it("stops at once on `true`, and only with the blow spent", () => {
    expect(stoppedByContact({ stopsOnContact: true } as StateDef, true, 1)).toBe(true);
    expect(stoppedByContact({ stopsOnContact: true } as StateDef, false, 99)).toBe(false);
    expect(stoppedByContact({} as StateDef, true, 99)).toBe(false);
  });

  it("with a number, not before that frame of the state", () => {
    const def = { stopsOnContact: 23 } as StateDef;
    expect(stoppedByContact(def, true, 22)).toBe(false);
    expect(stoppedByContact(def, true, 23)).toBe(true);
    expect(stoppedByContact(def, false, 23)).toBe(false);
  });
});

describe("spawnsNamed", () => {
  it("names what a bolt is rewritten as on its floor: Evil Energy's two", () => {
    const bolt = { initial: "fly", states: { fly: { anim: "a", burstsAbove: 8, landsAs: ["floor", "pillar"], transitions: [] } } } as unknown as StatesFile;
    expect(spawnsNamed(bolt).sort()).toEqual(["floor", "pillar"]);
  });

  const file = (states: StatesFile["states"]): StatesFile => ({ initial: "idle", states });

  it("collects every projectile the states fire, without repeating one", () => {
    const states = file({
      idle: { anim: "idle" },
      blast: { anim: "blast", fires: { spawn: "ki_bolt", at: [30, -50] } },
      blast_air: { anim: "blast_air", fires: { spawn: "ki_bolt", at: [30, -30] } },
      big: { anim: "big", fires: { spawn: "ki_bolt_big", at: [30, -50] } },
    });
    expect(spawnsNamed(states).sort()).toEqual(["ki_bolt", "ki_bolt_big"]);
  });

  it("collects what a shot puts out beside it too", () => {
    const states = file({
      kame: { anim: "kame", fires: { spawn: "kame_head", at: [36, -51], with: [{ spawn: "kame_base", at: [24, -51] }] } },
    });
    expect(spawnsNamed(states).sort()).toEqual(["kame_base", "kame_head"]);
  });

  it("is empty for a fighter who throws nothing, and for no states at all", () => {
    expect(spawnsNamed(file({ idle: { anim: "idle" } }))).toEqual([]);
    expect(spawnsNamed(null)).toEqual([]);
  });
});

describe("effectsNamed", () => {
  const file = (states: StatesFile["states"]): StatesFile => ({ initial: "idle", states });

  it("always includes the default, since a state without hitFx still sparks", () => {
    expect(effectsNamed(file({ idle: { anim: "idle" } }))).toEqual(["hit_spark"]);
  });

  it("collects every effect the states name, without repeating one", () => {
    const states = file({
      punch: { anim: "punch", hitFx: "hit_spark" },
      smash: { anim: "smash", hitFx: "spark_2" },
      kick: { anim: "kick", hitFx: "spark_2" },
      downed: { anim: "downed", groundFx: "dust" },
    });
    expect(effectsNamed(states).sort()).toEqual(["dust", "hit_spark", "spark_2"]);
  });

  it("survives an entity with no states at all", () => {
    expect(effectsNamed(null)).toEqual(["hit_spark"]);
  });

  it("takes the file's own default in place of the engine's", () => {
    const states = { ...file({ idle: { anim: "idle" } }), hitFx: "hit_spark" };
    expect(effectsNamed(states)).toEqual(["hit_spark"]);
  });

  it("loads what an animation's steps put out themselves", () => {
    const anims = { mae: { steps: [{}, { spawns: [{ name: "hit_spark" }] }] } };
    expect(effectsNamed(file({ idle: { anim: "idle" } }), anims).sort()).toEqual(["hit_spark"]);
  });

  it("loads what a scene puts out on the opponent", () => {
    const seize = { at: 1, place: [40, 0] as [number, number], anim: "m47", launch: { frame: 274, vel: [3, -8] as [number, number] }, bounces: [],
      release: { frame: 530, damage: 118, reaction: "reel_down", vel: [0, -4] as [number, number] },
      bursts: { fx: "burst_s", from: 276, to: 304, every: 4, at: [0, -28] as [number, number] } };
    expect(effectsNamed(file({ idle: { anim: "idle", seize } })).sort()).toEqual(["burst_s", "hit_spark"]);
  });

  it("loads the file's guard spark too", () => {
    const states = { ...file({ idle: { anim: "idle" } }), hitFx: "hit_spark", guardFx: "guard_spark" };
    expect(effectsNamed(states).sort()).toEqual(["guard_spark", "hit_spark"]);
  });
});

describe("hitFxOf", () => {
  const file = (hitFx?: string): StatesFile => ({ initial: "idle", hitFx, states: { idle: { anim: "idle" } } });

  it("prefers the state's spark, then the file's, then the engine's", () => {
    expect(hitFxOf({ anim: "punch", hitFx: "spark_2" }, file("hit_spark"))).toBe("spark_2");
    expect(hitFxOf({ anim: "punch" }, file("hit_spark"))).toBe("hit_spark");
    expect(hitFxOf({ anim: "punch" }, file())).toBe("hit_spark");
    expect(hitFxOf(undefined, null)).toBe("hit_spark");
  });

  it("takes the file's guard spark for a blocked blow, over the state's own", () => {
    const guarded = { ...file("hit_spark"), guardFx: "guard_spark" };
    expect(hitFxOf({ anim: "punch", hitFx: "spark_2" }, guarded, true)).toBe("guard_spark");
    expect(hitFxOf({ anim: "punch" }, guarded)).toBe("hit_spark");
    // no guard spark named: blocked looks as landed
    expect(hitFxOf({ anim: "punch", hitFx: "spark_2" }, file("hit_spark"), true)).toBe("spark_2");
  });
});

describe("screen", () => {
  it("refuses a cue the stage does not know", () => {
    const f = machine();
    f.states.idle.screen = [[200, "dark" as never]];
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": "screen" takes [frame, "dim" | "bright" | "white" | "restore"], not [200, dark]');
    f.states.idle.screen = [[200, "dim"]];
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });
});

describe("lasts", () => {
  it("refuses a bolt's life that is not a whole number of frames", () => {
    const f = machine();
    f.states.idle.lasts = 0;
    expect(validateStates(f, ANIMS).errors).toContain('state "idle": "lasts" must be a whole number of frames, 1 or more');
    f.states.idle.lasts = 80;
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });
});

describe("guarding", () => {
  it("refuses a reaction that blocks", () => {
    // The rule that makes a combo a combo: a fighter a blow already holds
    // cannot answer the next one, or every sequence is escapable.
    const f = machine();
    f.states.idle.rank = 1;
    f.states.idle.guarding = true;
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": a reaction (rank 1) cannot be "guarding"',
    );
  });

  it("lets a fighter who is their own block", () => {
    const f = machine();
    f.states.idle.guarding = true;
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });
});

describe("guardStateFor", () => {
  /** A fighter who blocks standing, and blocks differently while crouching. */
  function fighter(): StatesFile {
    return {
      initial: "idle",
      onGuard: "guard_hit",
      states: {
        idle: { anim: "idle", vel: [0, 0], turn: true, transitions: [] },
        crouch: {
          anim: "idle",
          vel: [0, 0],
          turn: true,
          guard: "guard_crouch",
          transitions: [],
        },
        guard_hit: { anim: "hurt", vel: [0, 0], turn: false, transitions: [] },
        guard_crouch: { anim: "hurt", vel: [0, 0], turn: false, transitions: [] },
      },
    };
  }

  it("uses the stance's own block when it declares one", () => {
    const f = fighter();
    expect(guardStateFor(f.states.crouch, f)).toBe("guard_crouch");
  });

  it("falls back to the fighter's default when the stance declares none", () => {
    const f = fighter();
    expect(guardStateFor(f.states.idle, f)).toBe("guard_hit");
  });

  it("cannot block at all when nothing names a guard", () => {
    const f = fighter();
    delete f.onGuard;
    expect(guardStateFor(f.states.idle, f)).toBeUndefined();
    // The crouch still can: its own is what it asked for, not a fallback.
    expect(guardStateFor(f.states.crouch, f)).toBe("guard_crouch");
  });

  it("refuses a guard that names a state which does not exist", () => {
    const f = fighter();
    f.states.crouch.guard = "guard_crouhc";
    expect(guardStateFor(f.states.crouch, f)).toBeUndefined();
  });

  it("has nothing to offer without a file", () => {
    expect(guardStateFor(undefined, undefined)).toBeUndefined();
  });
});

describe("a stance's own guard, through the validator", () => {
  function crouching(): StatesFile {
    const f = machine();
    f.onGuard = "guard_hit";
    const leaves = [{ when: "animEnd", to: "idle" } as const];
    f.states.guard_hit = { anim: "hurt", vel: [0, 0], turn: false, transitions: leaves };
    f.states.guard_crouch = {
      anim: "hurt",
      vel: [0, 0],
      turn: false,
      // A block blocks the way it already is: without this, a second blow
      // arriving during the first block falls back to the standing one.
      guard: "guard_crouch",
      transitions: leaves,
    };
    f.states.idle.guard = "guard_crouch";
    return f;
  }

  it("accepts a stance that names its own block", () => {
    expect(validateStates(crouching(), ANIMS).errors).toEqual([]);
  });

  it("reports a guard that names a state which does not exist", () => {
    const f = crouching();
    f.states.idle.guard = "guard_crouhc";
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "idle": guard state "guard_crouhc" does not exist',
    );
  });

  it("warns when a block would change stance halfway through a blocked string", () => {
    // The bug this exists for: the second blow of a string arrives while the
    // defender is still in the first block, so the block itself is what gets
    // asked how to cover. One that names none falls back to the file's and
    // stands a crouching fighter up (owner's recording, 2026-08-22).
    const f = crouching();
    delete f.states.guard_crouch.guard;
    expect(validateStates(f, ANIMS).warnings).toContain(
      'state "guard_crouch" is a block, but blocking again from it goes to ' +
        '"guard_hit" — a blocked string would change stance mid-way',
    );
  });

  it("is quiet about a block that covers the same way from itself", () => {
    const warnings = validateStates(crouching(), ANIMS).warnings.join(" ");
    expect(warnings).not.toContain("change stance mid-way");
  });

});

describe("a crouching defender keeps the crouch a blow arrives on", () => {
  /** Flinch and stagger, each with a low version; knockdown has none. */
  function defender(): StatesFile {
    return {
      initial: "idle",
      onGotHit: "hurt",
      states: {
        crouch: { anim: "idle", crouching: true },
        hurt: { anim: "hurt", rank: 1, ifAirborne: "hurt_air", ifCrouching: "hurt_crouch" },
        hurt_air: { anim: "hurt", rank: 1, airborne: true },
        hurt_crouch: { anim: "hurt", rank: 1, crouching: true },
        hurt_heavy: { anim: "hurt", rank: 2, ifCrouching: "hurt_heavy_crouch" },
        hurt_heavy_crouch: { anim: "hurt", rank: 2, crouching: true },
        knockdown: { anim: "hurt", rank: 3, airborne: true },
      },
    };
  }
  const LOW: StateDef = { anim: "crouch", crouching: true };
  const STANDING = undefined;
  const IN_AIR: StateDef = { anim: "jump", airborne: true };

  it("sends a low defender to the low version of the blow's reaction", () => {
    expect(reactionFor(undefined, defender(), LOW)).toBe("hurt_crouch");
    expect(reactionFor("hurt_heavy", defender(), LOW)).toBe("hurt_heavy_crouch");
  });

  it("stays standing when the defender is not low", () => {
    expect(reactionFor(undefined, defender(), STANDING)).toBe("hurt");
  });

  it("keeps the crouch through a string, because the reaction is low too", () => {
    // The failure this is here for: the second blow arrives while the defender
    // is already in the low reaction, so *that* is the state being asked. A
    // reaction not marked `crouching` would stand them up mid-string, which is
    // exactly what the crouching guard did on its first day.
    const f = defender();
    expect(reactionFor(undefined, f, f.states.hurt_crouch)).toBe("hurt_crouch");
  });

  it("lets airborne win when a state somehow claims both", () => {
    // You cannot crouch in mid-air, and a grounded reaction on a body in the
    // air erases the jump — the failure ifAirborne exists to prevent.
    const both: StateDef = { anim: "jump", airborne: true, crouching: true };
    expect(reactionFor(undefined, defender(), both)).toBe("hurt_air");
    expect(reactionFor(undefined, defender(), IN_AIR)).toBe("hurt_air");
  });

  it("invents nothing: a reaction with no low version is used as it stands", () => {
    expect(reactionFor("knockdown", defender(), LOW)).toBe("knockdown");
  });
});

describe("ifCrouching, through the validator", () => {
  function lowered(): StatesFile {
    const f = machine();
    f.onGotHit = "hurt";
    f.states.hurt = {
      anim: "hurt",
      rank: 1,
      ifCrouching: "hurt_crouch",
      transitions: [{ when: "stunEnd", to: "idle" }],
    };
    f.states.hurt_crouch = {
      anim: "hurt",
      rank: 1,
      crouching: true,
      transitions: [{ when: "stunEnd", to: "idle" }],
    };
    return f;
  }

  it("accepts a reaction with a low version that is itself low", () => {
    expect(validateStates(lowered(), ANIMS).errors).toEqual([]);
    expect(validateStates(lowered(), ANIMS).warnings.join(" ")).not.toContain("ifCrouching");
  });

  it("reports a low version that is not a state", () => {
    const f = lowered();
    f.states.hurt.ifCrouching = "hurt_crouhc";
    expect(validateStates(f, ANIMS).errors).toContain(
      'state "hurt": ifCrouching "hurt_crouhc" is not a state',
    );
  });

  it("warns about a low version that would stand the defender up", () => {
    const f = lowered();
    delete f.states.hurt_crouch.crouching;
    expect(validateStates(f, ANIMS).warnings).toContain(
      'state "hurt": ifCrouching "hurt_crouch" is not itself crouching — ' +
        "the next blow of a string would stand the defender up",
    );
  });

});

describe("a state that goes back into itself", () => {
  /** A loop while the attack button is held, played out to its end once it is let go. */
  function looping(): StatesFile {
    const f = withAttack();
    f.states.punch = {
      anim: "punch",
      transitions: [
        { when: ["animEnd", "held:attack"], to: "punch" },
        { when: "animEnd", to: "idle" },
      ],
    };
    return f;
  }
  const ENDED = { ...QUIET, animEnded: true };
  const HOLD = { ...NONE, holding: { ...NONE.holding, attack: true } };

  it("plays again when its animation ends and the condition holds", () => {
    const sm = new StateMachine(looping());
    sm.update(ATTACK, QUIET); // idle -> punch
    expect(sm.update(HOLD, ENDED)).toBe("punch");
  });

  it("does not restart before its animation ends, held or not", () => {
    const sm = new StateMachine(looping());
    sm.update(ATTACK, QUIET);
    expect(sm.update(HOLD, QUIET)).toBeNull();
  });

  it("leaves once let go, at the end of the pass", () => {
    const sm = new StateMachine(looping());
    sm.update(ATTACK, QUIET);
    expect(sm.update(NONE, QUIET)).toBeNull();
    expect(sm.update(NONE, ENDED)).toBe("idle");
  });

  it("still ignores a transition into itself with no animEnd in it", () => {
    const HOLD = { ...NONE, holding: { ...NONE.holding, attack: true } };
    const f = withAttack();
    f.states.idle.transitions?.unshift({ when: "held:attack", to: "idle" });
    const sm = new StateMachine(f);
    expect(sm.update(HOLD, QUIET)).toBeNull();
  });
});

describe("a queued transition: the next part, typed during this one", () => {
  // Vegeta's a4: from frame 8 a command for a5 is kept, and a5 starts only
  // when a4's animation has ended ($20:97c7, field f0).
  const STRIKE = { ...NONE, strike: true };
  function slide() {
    const f = machine();
    f.states.slide = {
      anim: "punch",
      transitions: [
        { when: "animEnd", to: "idle" },
        { when: "pressed:strike", to: "knee", queued: { from: 8 } },
      ],
    };
    f.states.knee = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    const sm = new StateMachine(f);
    sm.force("slide");
    return sm;
  }
  const ENDED = { ...QUIET, animEnded: true };
  const frames = (sm: StateMachine, n: number) => {
    for (let i = 0; i < n; i++) sm.update(NONE, QUIET);
  };

  it("is kept, not taken, and taken ahead of the other way out when the animation ends", () => {
    const sm = slide();
    frames(sm, 9);
    expect(sm.update(STRIKE, QUIET)).toBeNull();
    expect(sm.pressSpent).toBe("strike");
    frames(sm, 20);
    expect(sm.current).toBe("slide");
    expect(sm.update(NONE, ENDED)).toBe("knee");
  });

  it("is not looked for before its frame", () => {
    const sm = slide();
    frames(sm, 6);
    expect(sm.update(STRIKE, QUIET)).toBeNull();
    expect(sm.pressSpent).toBeNull();
    frames(sm, 5);
    expect(sm.update(NONE, ENDED)).toBe("idle");
  });

  it("is forgotten when something forces the state", () => {
    const sm = slide();
    frames(sm, 9);
    sm.update(STRIKE, QUIET);
    sm.force("slide");
    expect(sm.update(NONE, ENDED)).toBe("idle");
  });

  it("is refused without a frame, or with animEnd in its when", () => {
    const f = machine();
    f.states.idle.transitions?.push({ when: "pressed:strike", to: "slide" });
    f.states.slide = {
      anim: "punch",
      transitions: [
        { when: "animEnd", to: "idle" },
        { when: "animEnd", to: "idle", queued: { from: 1 } },
        { when: "pressed:strike", to: "idle", queued: { from: -1 } },
      ],
    };
    const errors = validateStates(f, ANIMS).errors;
    expect(errors.some((e) => e.includes("transition 1") && e.includes('"queued"'))).toBe(true);
    expect(errors.some((e) => e.includes("transition 2") && e.includes('"queued.from"'))).toBe(true);
  });
});

describe("command:<move>", () => {
  // the cartridge's command reader decides (input/command.ts); the machine only asks
  function special() {
    const f = machine();
    f.states.idle.transitions = [{ when: "command:a4", to: "slide" }, ...(f.states.idle.transitions ?? [])];
    f.states.slide = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    return f;
  }

  it("asks a command that follows a blow in the hit pause, the state's clock stopped", () => {
    const file: StatesFile = {
      initial: "blow",
      states: {
        blow: { anim: "a", transitions: [{ when: ["connected", "command:b4"], to: "counter" }, { when: "animEnd", to: "other" }] },
        counter: { anim: "a", transitions: [] },
        other: { anim: "a", transitions: [] },
      },
    } as StatesFile;
    const sm = new StateMachine(file);
    expect(sm.asksInPause).toBe(true);
    expect(sm.commandInPause(new Map())).toBeNull();
    expect(sm.commandInPause(new Map([["b4", "smash"]]))).toBe("counter");
    expect(sm.pressSpent).toBe("smash");
    expect(sm.startedByCommand).toBe(true);
    expect(sm.asksInPause).toBe(false);
  });

  it("fires when its command is met, and spends the button it was pressed with", () => {
    const sm = new StateMachine(special());
    expect(sm.update({ ...NONE, commands: new Map([["a5", "smash"]]) }, QUIET)).toBeNull();
    expect(sm.update({ ...NONE, commands: new Map([["a4", "smash"]]) }, QUIET)).toBe("slide");
    expect(sm.pressSpent).toBe("smash");
  });

  it("remembers the command's button through the states after it, until the next command", () => {
    const sm = new StateMachine(special());
    expect(sm.commandPress).toBeNull();
    sm.update({ ...NONE, commands: new Map([["a4", "smash"]]) }, QUIET);
    expect(sm.commandPress).toBe("smash");
    sm.update(NONE, { ...QUIET, animEnded: true });
    expect(sm.current).toBe("idle");
    expect(sm.commandPress).toBe("smash");
    sm.update({ ...NONE, commands: new Map([["a4", "blast"]]) }, QUIET);
    expect(sm.commandPress).toBe("blast");
  });

  it("says a special was started by its command, and nothing else was", () => {
    const sm = new StateMachine(special());
    sm.update({ ...NONE, commands: new Map([["a4", "smash"]]) }, QUIET);
    expect(sm.startedByCommand).toBe(true);
    expect(sm.startedByButton).toBe(true);
    sm.update(NONE, { ...QUIET, animEnded: true });
    expect(sm.current).toBe("idle");
    expect(sm.startedByCommand).toBe(false);
    sm.update({ ...NONE, commands: new Map([["a4", "smash"]]) }, QUIET);
    sm.force("idle");
    expect(sm.startedByCommand).toBe(false);
  });

  it("starts stopped a special begun by its command or by a direction + Ki, not a plain Ki", () => {
    const f = special();
    f.states.idle.transitions = [
      { when: ["held:down", "pressed:blast"], to: "ultimate" },
      { when: "pressed:blast", to: "ki" },
      ...(f.states.idle.transitions ?? []),
    ];
    f.states.ultimate = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.ki = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    const after = (input: InputSnapshot) => {
      const sm = new StateMachine(f);
      sm.update(input, QUIET);
      return [sm.current, sm.startsStopped, sm.startedByCommand];
    };
    expect(after({ ...NONE, commands: new Map([["a4", "smash"]]) })).toEqual(["slide", true, true]);
    expect(after({ ...NONE, down: true, blast: true })).toEqual(["ultimate", true, false]);
    expect(after({ ...NONE, blast: true })).toEqual(["ki", false, false]);
  });

  it("is a trigger the validator knows, by its two hex digits", () => {
    expect(validateStates(special(), ANIMS).errors).toEqual([]);
    const f = special();
    f.states.idle.transitions![0].when = "command:a";
    expect(validateStates(f, ANIMS).errors.some((e) => e.includes('unknown trigger "command:a"'))).toBe(true);
  });
});

describe("inputsOf", () => {
  // idle's inputs, borrowed: the original's landing and block call what idle calls ($0F:9EB1)
  function lending(inputsOf: StateDef["inputsOf"]): StatesFile {
    const f = machine();
    f.states.idle.transitions = [
      { when: "command:a4", to: "slide" },
      { when: "pressed:attack", to: "punch" },
      { when: ["held:fwd", "pressed:dash"], to: "dash" },
      ...(f.states.idle.transitions ?? []),
    ];
    for (const s of ["slide", "punch", "dash"]) f.states[s] = { anim: "punch", transitions: [{ when: "animEnd", to: "idle" }] };
    f.states.blocked = { anim: "hurt", inputsOf, transitions: [{ when: "animEnd", to: "idle" }] };
    f.initial = "blocked";
    return f;
  }
  const run = (sm: StateMachine, frames: number) => {
    for (let i = 0; i < frames; i++) sm.update(NONE, QUIET);
  };

  it("starts what the lender would, ahead of its own, from its frame on and not before", () => {
    const sm = new StateMachine(lending({ state: "idle", from: 4 }));
    run(sm, 2);
    expect(sm.update(ATTACK, QUIET)).toBeNull();
    expect(sm.update(ATTACK, QUIET)).toBe("punch");
  });

  it("borrows a way in that waits out the rest after an attack: A1 off a landing", () => {
    const f = lending({ state: "idle", only: "buttons" });
    const rest = (f.states.idle.transitions ?? []).filter((t) => t.when !== "pressed:attack");
    f.states.idle.transitions = [{ when: ["pressed:attack", "!resting:rush"], to: "punch" }, ...rest];
    expect(new StateMachine(f).update(ATTACK, QUIET)).toBe("punch");
    expect(new StateMachine(f).update(ATTACK, { ...QUIET, restingFrom: "rush" })).toBeNull();
  });

  it("with only buttons, takes commands and presses but not the directions nor the dash", () => {
    const sm = new StateMachine(lending({ state: "idle", only: "buttons" }));
    expect(sm.update(FWD, QUIET)).toBeNull();
    expect(sm.update({ ...FWD, dash: true }, QUIET)).toBeNull();
    expect(sm.update({ ...NONE, commands: new Map([["a4", "smash"]]) }, QUIET)).toBe("slide");
    expect(sm.startedByCommand).toBe(true);
  });

  it("borrows only inputs: never the lender's animEnd or clock", () => {
    const f = lending({ state: "idle" });
    f.states.idle.transitions!.push({ when: "animEnd", to: "punch" }, { when: ["frames:1", "held:up"], to: "punch" });
    f.states.blocked.transitions = [];
    const sm = new StateMachine(f);
    expect(sm.update({ ...NONE, up: true }, { ...QUIET, animEnded: true })).toBeNull();
  });

  it("without it, the state keeps to its own transitions", () => {
    const sm = new StateMachine(lending(undefined));
    expect(sm.update(ATTACK, QUIET)).toBeNull();
  });

  it("is refused naming no state, a state that borrows too, or a frame below 0", () => {
    const anims = { ...ANIMS } as Record<string, AnimInfo>;
    const errors = (of: StateDef["inputsOf"], lenderBorrows = false) => {
      const f = lending(of);
      if (lenderBorrows) f.states.idle.inputsOf = { state: "walk_fwd" };
      return validateStates(f, anims).errors.filter((e) => e.includes("inputsOf"));
    };
    expect(errors({ state: "idle", from: 4 })).toEqual([]);
    expect(errors({ state: "nowhere" })).toHaveLength(1);
    expect(errors({ state: "idle" }, true)).toHaveLength(1);
    expect(errors({ state: "idle", from: -1 })).toHaveLength(1);
  });
});

describe("goku's landing", () => {
  const goku = JSON.parse(readFileSync(fileURLToPath(new URL("../../data/entities/goku/states.json", import.meta.url)), "utf8")) as StatesFile;

  it("jumps again the way the stick is held, as $0D:F9BD does on ↑", () => {
    const from = (input: typeof NONE) => {
      const sm = new StateMachine(goku);
      sm.force("land");
      return sm.update(input, QUIET);
    };
    expect([from({ ...UP, fwd: true }), from({ ...UP, back: true }), from(UP)]).toEqual(["jump_fwd", "jump_back", "jump_up"]);
  });
});

describe("mayTurn", () => {
  it("lets a state with turn turn on any frame, and one without on none", () => {
    expect(mayTurn({ anim: "m", turn: true }, 0)).toBe(true);
    expect(mayTurn({ anim: "m", turn: false }, 99)).toBe(false);
  });

  it("holds a turnFrom state still until its frame", () => {
    expect(mayTurn({ anim: "m", turn: false, turnFrom: 32 }, 31)).toBe(false);
    expect(mayTurn({ anim: "m", turn: false, turnFrom: 32 }, 32)).toBe(true);
  });

  it("is refused by the validator when it is no frame", () => {
    const f = machine();
    f.states.idle = { ...f.states.idle, turnFrom: -1 };
    expect(validateStates(f, ANIMS).errors.join()).toContain('"turnFrom"');
  });
});

describe("StateMachine.entered: the first frame a fighter can act takes what he asked for", () => {
  /** A punch that ends into idle, from which a press of attack starts it again. */
  function punching(): StatesFile {
    const f = withAttack();
    f.states.punch = { anim: "punch", transitions: [{ when: "frames:2", to: "walk_fwd" }, { when: "animEnd", to: "idle" }] };
    return f;
  }

  it("fires a press in the state just entered, on the frame it was entered", () => {
    const sm = new StateMachine(punching());
    sm.update(NONE, QUIET);
    sm.update(ATTACK, QUIET); // idle -> punch
    sm.update(NONE, { ...QUIET, animEnded: true }); // punch -> idle
    expect(sm.entered(ATTACK, QUIET)).toBe("punch");
    expect(sm.pressSpent).toBe("attack");
  });

  it("leaves the clock alone: the state's frames count from the next update", () => {
    const sm = new StateMachine(punching());
    sm.update(NONE, { ...QUIET });
    sm.entered(ATTACK, QUIET); // idle -> punch, its clock at 0
    sm.update(NONE, QUIET);
    expect(sm.current).toBe("punch");
    sm.update(NONE, QUIET);
    expect(sm.current).toBe("walk_fwd");
  });

  it("does not carry the signal that began the state through the next one", () => {
    const sm = new StateMachine(punching());
    sm.update(ATTACK, QUIET); // idle -> punch
    sm.update(NONE, { ...QUIET, animEnded: true }); // punch -> idle
    sm.update(ATTACK, QUIET); // idle -> punch
    expect(sm.entered(NONE, { ...QUIET, animEnded: true })).toBeNull();
    expect(sm.current).toBe("punch");
  });

  it("keeps a press the buffer's whole window, though the move it waits on ends on the window's last frame", () => {
    const sm = new StateMachine(withAttack());
    const buffer = new InputBuffer();
    sm.update(ATTACK, QUIET); // idle -> punch
    const frames: string[] = [];
    // pressed on frame 0, and the punch ends on frame BUFFER_FRAMES - 1, as an entity runs them
    for (let frame = 0; frame < BUFFER_FRAMES; frame++) {
      if (frame === 0) buffer.press("attack");
      const input = () => ({ ...NONE, attack: buffer.has("attack") });
      const signals = { ...QUIET, animEnded: frame === BUFFER_FRAMES - 1 };
      const before = sm.current;
      const changed = sm.update(input(), frame === 0 ? QUIET : signals);
      if (sm.pressSpent) buffer.consume(sm.pressSpent);
      if (changed && changed !== before && sm.entered(input(), QUIET) && sm.pressSpent) buffer.consume(sm.pressSpent);
      frames.push(sm.current);
      buffer.tick();
    }
    expect(frames.at(-1)).toBe("punch");
    expect(buffer.has("attack")).toBe(false);
  });
});

describe("the combo trigger", () => {
  it("fires only while the opponent is in a combo of his", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "combo", to: "walk_fwd" }];
    const at = (combo: boolean) => {
      const sm = new StateMachine(f);
      sm.update(NONE, { ...QUIET, combo });
      return sm.current;
    };
    expect(at(false)).toBe("idle");
    expect(at(true)).toBe("walk_fwd");
  });
});

describe("the wall trigger", () => {
  it("fires only once the body was stopped at an edge", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "wall", to: "walk_fwd" }];
    const at = (walled: boolean) => {
      const sm = new StateMachine(f);
      sm.update(NONE, { ...QUIET, walled });
      return sm.current;
    };
    expect(at(false)).toBe("idle");
    expect(at(true)).toBe("walk_fwd");
  });
});

describe("the ki trigger", () => {
  it("asks for that much ki or more, and negated, for less", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "!ki:5", to: "walk_fwd" }];
    const at = (ki: number) => {
      const sm = new StateMachine(f);
      sm.update(NONE, { ...QUIET, ki });
      return sm.current;
    };
    expect(at(5)).toBe("idle");
    expect(at(4)).toBe("walk_fwd");
  });

  it("is a trigger the validator knows", () => {
    const f = machine();
    f.states.idle.transitions = [{ when: "ki:10", to: "walk_fwd" }];
    expect(validateStates(f, ANIMS).errors).toEqual([]);
  });
});

describe("the vanish's triggers", () => {
  const goes = (when: string, input: Partial<typeof NONE> & { boost?: boolean }, signals: Partial<typeof QUIET> & { chase?: boolean; chased?: number; flown?: number; landing?: boolean; stunLeft?: number }) => {
    const f = machine();
    f.states.idle.transitions = [{ when, to: "walk_fwd" }];
    const sm = new StateMachine(f);
    sm.update({ ...NONE, ...input }, { ...QUIET, ...signals });
    return sm.current === "walk_fwd";
  };

  it("chase: the opponent flies off a blow a vanish may chase", () => {
    expect([goes("chase", {}, { chase: true }), goes("chase", {}, { chase: false })]).toEqual([true, false]);
  });

  it("pressed:boost: RB this frame", () => {
    expect([goes("pressed:boost", { boost: true }, {}), goes("pressed:boost", {}, {})]).toEqual([true, false]);
  });

  it("landing: the flight a vanish may chase about to end on the floor", () => {
    expect([goes("landing", {}, { landing: true }), goes("landing", {}, {})]).toEqual([true, false]);
  });

  it("stun:N: that much hitstun left or more, a held clock always", () => {
    expect([goes("stun:20", {}, { stunLeft: 19 }), goes("stun:20", {}, { stunLeft: 20 }), goes("stun:20", {}, { stunLeft: Infinity }), goes("stun:20", {}, {})]).toEqual([false, true, true, false]);
  });

  it("flown:N: the opponent has flown that many frames off a blow a vanish may chase", () => {
    expect([goes("flown:18", {}, { flown: 17 }), goes("flown:18", {}, { flown: 18 }), goes("flown:18", {}, {})]).toEqual([false, true, false]);
  });

  it("chased:N: that many vanishes this combo, or more", () => {
    expect([goes("!chased:3", {}, { chased: 2 }), goes("!chased:3", {}, { chased: 3 })]).toEqual([true, false]);
  });
});
