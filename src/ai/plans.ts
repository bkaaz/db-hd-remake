import { NO_INPUT, type WorldInput } from "../entity/entity";
import type { Sight } from "./sight";

/**
 * What the AI does once it has chosen: a plan is a short run of hands — walk
 * in, a rush of so many blows, a guard held — played out frame by frame. The
 * choosing is `brain.ts`'s; a plan only knows how to do its one thing, and when
 * it is done.
 */
export interface Plan {
  /** What the recording calls it: `rush 3 fwd`. */
  name: string;
  /** The hands for frame `f` of the plan, seeing `s`; null once it is over. */
  at(f: number, s: Sight): Hands | null;
}

/**
 * One frame's hands, in the dummy's words: directions and buttons held, and
 * the buttons going down this frame. `fwd` and `back` are the AI's own facing.
 */
export interface Hands {
  hold?: string[];
  press?: string[];
}

/** Horizontal distance between the two, in world px. */
export const gap = (s: Sight): number => Math.abs(s.foe.x - s.me.x);

/** Holds `dir` for `frames`, or until `stop` says it has gone far enough. */
export function walk(name: string, dir: "fwd" | "back", frames: number, stop: (s: Sight) => boolean = () => false): Plan {
  return { name, at: (f, s) => (f >= frames || stop(s) ? null : { hold: [dir] }) };
}

export function wait(frames: number): Plan {
  return { name: `wait ${frames}`, at: (f) => (f >= frames ? null : {}) };
}

/** Frames between the rush's presses: inside a blow, so each is kept until its cancel opens. */
const RUSH_EVERY = 8;

/** `hits` presses of Attack, then the ender — a direction with Smash, Smash alone, or none — and over once his blows are. */
export function rush(hits: number, ender: "fwd" | "back" | "down" | "smash" | "none"): Plan {
  const end = hits * RUSH_EVERY;
  return {
    name: `rush ${hits} ${ender}`,
    at: (f, s) => {
      if (f < end) return f % RUSH_EVERY === 0 ? { press: ["attack"] } : {};
      if ((f > end + RUSH_EVERY && !s.me.attacking) || f > end + 90) return null;
      if (ender === "none") return {};
      // the direction held while the press waits in the buffer: the ender is chosen as it comes out
      return { hold: ender === "smash" ? [] : [ender], press: f === end ? ["smash"] : [] };
    },
  };
}

/** Down + Attack, the sweep. */
export const sweep = (): Plan => ({ name: "sweep", at: (f) => (f >= 24 ? null : { hold: ["down"], press: f === 0 ? ["attack"] : [] }) });

/** Attack and Smash together, the throw. */
export const grab = (): Plan => ({ name: "throw", at: (f) => (f >= 30 ? null : f === 0 ? { press: ["attack", "smash"] } : {}) });

/** A jump towards him, Attack on the way down. */
export const jumpIn = (): Plan => ({
  name: "jump in",
  at: (f) => (f >= 40 ? null : f < 3 ? { hold: ["up", "fwd"] } : f === 16 ? { press: ["attack"] } : {}),
});

/** A jump straight up and nothing in it, over when he is down again: a body for a check to catch in the air. */
export const jumpUp = (): Plan => ({
  name: "jump up",
  at: (f, s) => (f > 6 && !s.me.airborne ? null : f < 6 ? { hold: ["up"] } : {}),
});

/** Frames of quiet after his blow before the guard comes down. */
const GUARD_AFTER = 8;

/** The guard held at least `frames`, then while he attacks, and a moment after. */
export function guard(frames = 0): Plan {
  let quiet = 0;
  return {
    name: frames ? `guard ${frames}` : "guard",
    at: (f, s) => {
      quiet = s.foe.attacking ? 0 : quiet + 1;
      return f >= frames && quiet > GUARD_AFTER ? null : { hold: ["guard"] };
    },
  };
}

/**
 * A counter, `after` frames on: on his feet guard pressed with towards held
 * — the easy one, kept armed by holding both — reeling guard alone
 * (`combat.md` §5). Its window is the engine's; this only presses.
 */
export function counter(reeling: boolean, after: number): Plan {
  const hold = reeling ? [] : ["fwd", "guard"];
  return {
    name: reeling ? `counter reeling +${after}` : `counter +${after}`,
    at: (f) => (f < after ? {} : f > after + 9 ? null : { hold, press: f === after ? ["guard"] : [] }),
  };
}

/** Frames a chase is asked for before it gives up: a flight's worth. */
const CHASE_FOR = 45;

/** RB while he flies, down held for the one over him, until it is gone into the vanish. */
export function chase(down: boolean): Plan {
  return {
    name: down ? "chase down" : "chase",
    at: (f, s) => (f > CHASE_FOR || s.me.gone || !s.foe.chaseable ? null : { hold: down ? ["down"] : [], press: f % 3 === 0 ? ["boost"] : [] }),
  };
}

/** A direction with Ki — forward, back, down the ultimate, or none the ki blast — Ki held `held` frames for its charge. */
export function special(dir: "fwd" | "back" | "down" | "none", held: number): Plan {
  const hold = dir === "none" ? [] : [dir];
  return {
    name: `special ${dir}${held ? ` held ${held}` : ""}`,
    at: (f, s) => {
      if (f === 0) return { hold, press: ["blast"] };
      if (f <= held) return { hold: ["blast"] };
      // over once the shot is out and he is free; a ki he cannot pay for comes to nothing
      return f > held + 120 || (f > held + 8 && !s.me.attacking) ? null : {};
    },
  };
}

/** Charge (LB) held, filling ki. */
export const charge = (frames: number): Plan => ({ name: `charge ${frames}`, at: (f) => (f >= frames ? null : { hold: ["charge"] }) });

const BUTTONS = ["attack", "guard", "smash", "blast", "strike", "dash", "charge", "boost"] as const;
type Button = (typeof BUTTONS)[number];
const isButton = (t: string): t is Button => (BUTTONS as readonly string[]).includes(t);

/** The hands as the world's input, which knows left and right only. */
export function inputOf(hands: Hands | null, facing: 1 | -1): WorldInput {
  const world: WorldInput = { ...NO_INPUT, holding: { ...NO_INPUT.holding } };
  for (const t of [...(hands?.hold ?? []), ...(hands?.press ?? [])]) {
    if (isButton(t)) world.holding[t] = true;
    else if (t === "fwd") world[facing > 0 ? "right" : "left"] = true;
    else if (t === "back") world[facing > 0 ? "left" : "right"] = true;
    else if (t === "up" || t === "down") world[t] = true;
  }
  for (const t of hands?.press ?? []) if (isButton(t)) world[t] = true;
  return world;
}
