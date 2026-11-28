import type { Entity } from "../entity/entity";

/**
 * What the AI sees of the fight: a few plain facts about each body, read off
 * the entities once a frame. The AI decides from these and nothing else, so it
 * can be tested with a hand-written one, and what it may know stays a short
 * list here — a player sees bodies, not hitboxes or frame counts.
 */
export interface Sight {
  me: Body;
  foe: Body;
}

export interface Body {
  x: number;
  facing: 1 | -1;
  /** His state's name, for the recording only — never a reason to act. */
  state: string;
  airborne: boolean;
  /** In a blow, gone in one coming, or with a shot out. */
  attacking: boolean;
  /** Reeling from a blow. */
  stunned: boolean;
  /** On the floor or getting up: blows pass through him. */
  lying: boolean;
  /** Flying off a blow a vanish may chase, and how many frames of it. */
  chaseable: boolean;
  flown: number;
  ki: number;
}

/** One body as the AI sees it. */
export function bodyOf(e: Entity): Body {
  return {
    x: e.x,
    facing: e.facing,
    state: e.state,
    airborne: e.airborne,
    attacking: e.attacking,
    stunned: e.stunned,
    lying: e.invulnerable,
    chaseable: e.chaseable,
    flown: e.flown,
    ki: e.debug.ki,
  };
}

/** The fight from `me`'s side. */
export const sightOf = (me: Entity, foe: Entity): Sight => ({ me: bodyOf(me), foe: bodyOf(foe) });
