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
  /**
   * Blows of its own landed on him this combo — seen at once, never late: a
   * player sees his blow connect in its pause, which is when he confirms it.
   */
  landed: number;
}

export interface Body {
  x: number;
  facing: 1 | -1;
  /**
   * His state's name: a new one is a new move begun, which a player sees as a
   * new drawing. Never read for what it is called.
   */
  state: string;
  airborne: boolean;
  /** In a blow, gone in one coming, or with a shot out. */
  attacking: boolean;
  /** His blow can still land: attacking without it is the blow's recovery. */
  canHit: boolean;
  /** Reeling from a blow. */
  stunned: boolean;
  /** In a reaction to a blow, of any rank — reeling, falling, bouncing — where nothing he presses counts. */
  reacting: boolean;
  /** Blows landed on him this combo: one more is one more taken. */
  hits: number;
  /** Gone in a vanish or a counter's teleport. */
  gone: boolean;
  /** On the floor or getting up: blows pass through him. */
  lying: boolean;
  /** Flying off a blow a vanish may chase, and how many frames of it. */
  chaseable: boolean;
  flown: number;
  ki: number;
}

/** One body as the AI sees it. */
export function bodyOf(e: Entity): Body {
  const debug = e.debug;
  return {
    x: e.x,
    facing: e.facing,
    state: e.state,
    airborne: e.airborne,
    attacking: e.attacking,
    canHit: e.canHit,
    stunned: e.stunned,
    reacting: debug.rank > 0,
    hits: e.combo.hits,
    gone: e.hidden,
    lying: e.invulnerable,
    chaseable: e.chaseable,
    flown: e.flown,
    ki: debug.ki,
  };
}

/** The fight from `me`'s side. */
export const sightOf = (me: Entity, foe: Entity): Sight => ({ me: bodyOf(me), foe: bodyOf(foe), landed: foe.combo.hits });
