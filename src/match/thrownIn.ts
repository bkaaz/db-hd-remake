/**
 * What keeps a bolt alive that its thrower's move holds up (`endsWithMove`):
 * the original tests his move, not a part of it — Energy Field while he is in
 * `ab` or `d2` ($0F:BB51), Final Flash's head through `ac` and `b5`
 * ($0F:BE66) — so a move cut into parts, or followed by its hold, keeps it.
 */

/** The move an exported animation plays, `mac_2` → `ac`; any other animation is its own name. */
export function moveOfAnim(anim: string): string {
  return /^m([0-9a-f]{2})(?:_\d+)?$/.exec(anim)?.[1] ?? anim;
}

/** The moves the bolt lives through: those named, or the one its thrower was playing as it went out. */
export function movesHeld(endsWithMove: true | readonly string[], throwerAnim: string): readonly string[] {
  return endsWithMove === true ? [moveOfAnim(throwerAnim)] : endsWithMove;
}

/**
 * Whether the thrower has left every move the bolt lives through — or is
 * held by the other, whose hold may keep his pose, and so that move's
 * animation, while he is out of it (owner, 2026-12-06).
 */
export function leftMove(moves: readonly string[], throwerAnim: string, held = false): boolean {
  return held || !moves.includes(moveOfAnim(throwerAnim));
}

/**
 * Frames a bolt plays this frame of the fight. A pause stills it, unless it
 * flies through pauses; a boost stills every bolt but one held up by its
 * thrower's move, which keeps up with his charge — Mr. Buu's ball forming at
 * his hands grows and goes as fast, rather than waiting beside the one he
 * throws (owner, 2026-12-05).
 */
export function framesPlayed(paused: boolean, throughPause: boolean, heldUp: boolean, ownerBoosted: number): number {
  if (!paused || throughPause) return 1;
  return heldUp ? ownerBoosted : 0;
}

/** Whether a shot is the ball held at his hands that a bolt of the same name he now puts out throws (`Projectiles.throwHeld`). */
export function thrownOver<T>(shot: { name: string; owner: T; thrownIn: readonly string[] | null }, name: string, owner: T): boolean {
  return shot.name === name && shot.owner === owner && shot.thrownIn !== null;
}

/** Whether a shot that strikes ends his move (`shotLanded`): one living through it still, not one put out so and flown free since — Buu's sphere, thrown. */
export function landsHeld(thrownIn: readonly string[] | null, holdsNow: unknown): boolean {
  return thrownIn !== null && holdsNow !== undefined;
}
