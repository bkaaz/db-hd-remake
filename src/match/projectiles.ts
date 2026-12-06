import type { Container } from "pixi.js";
import type { Bounds } from "../combat/push";
import { Entity, NO_INPUT } from "../entity/entity";
import { effectsNamed, spawnsNamed } from "../entity/states";
import { loadEntityDef, type EntityDef } from "../entity/entityDef";
import { landBlow, type BlowContext, type BlowResult } from "./blow";
import { boxToWorld, contact, type WorldRect } from "../combat/hit";
import { afterStep, bracedStep, Grinding, wentThrough, SLOWED_TO, pusher, strengthOf } from "./shotsMeet";
import { objectGone } from "../camera/camera";
import { logEvent } from "../log";
import { nextRadius } from "../combat/ball";
import { keepAround } from "./around";
import { framesPlayed, landsHeld, leftMove, movesHeld, thrownOver } from "./thrownIn";
import { braceToll } from "../entity/block";

/** No edge holds a bolt back: it is gone once it strays too far (`objectGone`). */
const ANYWHERE: Bounds = { min: -Infinity, max: Infinity };
/** How far from the camera's x a `keptOnScreen` bolt may go ($0F:C6D3, $0F:C6ED). */
const SCREEN_EDGE = { left: 0x10, right: 0xf0 };

/** One bolt in the air, the only body it may hit, and who is owed the news. */
interface Live {
  /** Its spawn's name, for the log. */
  name: string;
  bolt: Entity;
  foe: Entity;
  /**
   * Told when this bolt leaves the world, and nothing else. The bolt itself
   * still has no way to reach him (ADR 0014) — this is bookkeeping held out
   * here, so that a fighter can hold a pose until what he threw is gone.
   */
  owner: Entity;
  /** What came out beside it (`fires.with`): drawn and moved, never hitting, gone with it. */
  companions: Entity[];
  /** Of those, the ones that keep their place beside it (`around`). */
  kept: Map<Entity, [number, number]>;
  /**
   * The rest, a shot's base at his hands: where each stays on its owner, forward
   * of him and down from him — moved with him, not left in the air where he
   * fired when he is pushed or hit (owner, 2026-11-28).
   */
  onHands: Map<Entity, { ahead: number; down: number }>;
  /** The owner's moves the base lives through: gone the moment he leaves them, a blow taken or the move over. */
  firedIn: readonly string[];
  /** Whether the owner draws a band to it — only this bolt may say where its head is. */
  beam: boolean;
  /** `rides`: where it stays on its owner, forward of him and down from him, in game px. */
  ride: { ahead: number; down: number } | null;
  /** `endsWithMove`: the owner's moves it lives through; gone when he leaves them. */
  thrownIn: readonly string[] | null;
}

/** A blow a bolt landed, and who took it — enough for the recording. */
export interface ProjectileHit {
  result: BlowResult;
  foe: Entity;
}

/**
 * The bolts in the air: entities that fly on their own and hit somebody.
 *
 * **An effect that can hurt you is not an effect.** A spark is played and
 * forgotten (`src/fx/effects.ts`); a bolt keeps a hit box, travels, and goes
 * through exactly the same `landBlow` a fist does — which is why it is an
 * `Entity` with a `states.json` of its own rather than a special case in the
 * engine. Its damage, its reaction and its speed are authored where every other
 * blow's are, and the editor can open it.
 *
 * What it does *not* share with a fighter: no input, no gravity, no push, no
 * opponent to turn toward. It flies until it connects or strays off the screen.
 */
export class Projectiles {
  private readonly defs = new Map<string, EntityDef>();
  private readonly live: Live[] = [];
  /** Companions whose bolt is gone, playing their `onRelease` state out. */
  private readonly leaving: Entity[] = [];
  /** Shots of the two fighters touching, a point off both every few frames. */
  private readonly grinding = new Grinding<Live>();
  /** Shots grinding on a fighter who braces in a Smash's charge, each paired with itself. */
  private readonly onBraces = new Grinding<Live>();
  /** Fighters a shot slowed last frame, in a move that meets shots: their speed back once it no longer does. */
  private slowed = new Set<Entity>();
  /** How far ahead of each shot its foe was last frame: one it went through between a beam's strikes still met. */
  private ahead = new Map<Live, number>();
  /** Balls a hit let go, shrinking where it struck. */
  private fading: { owner: Entity; x: number; y: number; radius: number }[] = [];

  private constructor(
    /** The game's world, in game px. */
    private readonly world: Container,
    private readonly scale: number,
  ) {}

  /** Load the named spawns, tolerating any that are missing, like effects. */
  static async load(
    world: Container,
    names: string[],
    scale: number,
  ): Promise<Projectiles> {
    const projectiles = new Projectiles(world, scale);
    const queue = [...names];
    for (let name = queue.shift(); name; name = queue.shift()) {
      if (projectiles.defs.has(name)) continue;
      try {
        const def = await loadEntityDef(name);
        projectiles.defs.set(name, def);
        // what it becomes is a bolt too, and only it says so
        queue.push(...spawnsNamed(def.states));
      } catch (e) {
        console.warn(`[projectiles] no "${name}" — run \`npm run lift\`. ${String(e)}`);
      }
    }
    return projectiles;
  }

  /** Nothing in the air: a round does not end over a shot that could still land. */
  get empty(): boolean {
    return this.live.length === 0;
  }

  /** The sparks the bolts themselves ask for, so the scene can load those too. */
  effectsNeeded(): string[] {
    return [...this.defs.values()].flatMap((def) => effectsNamed(def.states));
  }

  /**
   * Put a bolt in the world, aimed the way its owner faces.
   *
   * `groundY` is the height it was fired at: a bolt's state is not airborne, so
   * the engine holds it on its own ground line every frame — which is exactly
   * the flat trajectory wanted, with no gravity and no special case.
   */
  spawn(
    from: {
      spawn: string;
      state?: string;
      x: number;
      y: number;
      facing: 1 | -1;
      size: number;
      with: { spawn: string; x: number; y: number; around?: [number, number] }[];
      beam: boolean;
    },
    owner: Entity,
    foe: Entity,
  ): void {
    const def = this.defs.get(from.spawn);
    // Nothing to spawn is still an ending: a fighter holding a pose until his
    // bolt is gone would hold it for ever if the bolt never existed.
    if (!def) {
      owner.spawnEnded();
      return;
    }
    const held = this.throwHeld(from.spawn, owner);
    // it sounds on its thrower's side, as the original plays it by the thrower
    const bolt = new Entity(def, this.scale, owner.sounds);
    bolt.dressAs(owner);
    bolt.hitstopScale = owner.hitstopScale;
    // Bigger, not faster. `size` multiplies the drawing and the boxes placed
    // through it; the world scale that turns px-per-frame into movement is the
    // scene's, or a fully charged bolt would cross the stage in half the time.
    bolt.size = from.size;
    // One drawing, two flights: which one is the move's choice, and the flight
    // itself is authored in the bolt's own states.
    if (from.state) bolt.forceState(from.state);
    bolt.facing = from.facing;
    // Its blows come from where it is heading, not from where it is: see
    // `Entity.travels`.
    bolt.travels = true;
    const full = def.states?.eatsShots ? Infinity : def.states?.strength ?? strengthOf(Math.max(0, ...Object.values(def.states?.states ?? {}).map((s) => s.damage ?? 0)));
    // the ball thrown is the one held: what it lost in his hands stays lost
    bolt.strength = { full, left: Math.min(full, held?.bolt.strength.left ?? full), own: def.states?.strength !== undefined || full === Infinity };
    // one that falls has the floor under it, not the height it left from (Vertical Ki)
    const above = bolt.burstsAbove;
    bolt.groundY = above === undefined ? (bolt.fallsToFloor ? owner.groundY : from.y) : owner.groundY - above * this.scale;
    bolt.x = from.x;
    bolt.y = from.y;
    this.world.addChild(bolt.view);
    const kept = new Map<Entity, [number, number]>();
    const onHands = new Map<Entity, { ahead: number; down: number }>();
    const companions = from.with.flatMap((w) => {
      const companion = this.defs.get(w.spawn);
      if (!companion) return [];
      const e = new Entity(companion, this.scale, owner.sounds);
      e.dressAs(owner);
      e.facing = w.around ? 1 : from.facing;
      e.groundY = e.y = w.y;
      e.x = w.x;
      if (w.around) kept.set(e, w.around);
      else onHands.set(e, { ahead: (w.x - owner.x) * from.facing, down: w.y - owner.y });
      this.world.addChild(e.view);
      return [e];
    });
    const ride = bolt.rides ? { ahead: (bolt.x - owner.x) * from.facing, down: bolt.y - owner.y } : null;
    this.live.push({
      name: from.spawn,
      bolt,
      foe,
      owner,
      companions,
      kept,
      onHands,
      // the base on his hands lives through every move its bolt does: Final Flash's hold (b5) as well as its shot (ac)
      firedIn: movesHeld(bolt.endsWithMove ?? true, owner.animation),
      beam: from.beam,
      ride,
      thrownIn: bolt.endsWithMove ? movesHeld(bolt.endsWithMove, owner.animation) : null,
    });
    if (held) this.grinding.handOver(held, this.live[this.live.length - 1]);
    logEvent(`bolt ${from.spawn} out at x ${Math.round(bolt.x)}`);
  }

  /**
   * Fly, hit, and sweep away whatever is finished.
   *
   * A hit pause holds the bolts too — a blow that freezes the fighters while a
   * second bolt keeps travelling would give the freeze away. A bolt that lands
   * is gone in the same frame: it left its burst behind through `hitFx`, which
   * is the effect machinery doing what it already did for sparks.
   */
  update(paused: boolean, view: { x: number; y: number }, impact: BlowContext): ProjectileHit[] {
    const hits: ProjectileHit[] = [];
    // the first to land stops the rest where they are: Kakusan's three take their turns ($30B2)
    let halted = paused;
    const grinding = paused ? new Map<Live, Live>() : this.grind(impact);
    const braced = paused ? new Set<Live>() : this.grindOnBraces(impact);
    // oldest first, as the original's slots: of Kakusan's three, the first to be put out strikes first
    for (const shot of [...this.live]) {
      const { name, bolt, foe, owner, companions, kept, onHands, firedIn, beam, ride, thrownIn } = shot;
      // a boost stills every bolt but what lives through his move alone: it grows and goes as fast as his charge (Mr. Buu's Mightiness Bomber, owner 2026-12-05)
      // of two grinding the stronger goes slowed and the weaker stands, two as strong stand
      const against = grinding.get(shot);
      const leads = against ? pusher(bolt.strength.left, against.bolt.strength.left) === 1 : true;
      const steps = leads && !braced.has(shot) ? framesPlayed(paused, bolt.throughPause, !!thrownIn, owner.boosted) : 0;
      const from = bolt.x;
      for (let i = 0; i < steps; i++) {
        bolt.aimAt(foe.y);
        bolt.update(NO_INPUT, null, ANYWHERE);
      }
      if (against && leads) bolt.x = from + (bolt.x - from) * SLOWED_TO;
      if (bolt.keptOnScreen) bolt.x = Math.max(view.x + SCREEN_EDGE.left, Math.min(view.x + SCREEN_EDGE.right, bolt.x));
      // the original's object takes its thrower's place every frame (Energy Field, $0F:BBB3)
      if (ride) {
        bolt.x = owner.x + ride.ahead * owner.facing;
        bolt.y = bolt.groundY = owner.y + ride.down;
      }
      for (let i = 0; i < framesPlayed(paused, false, !!thrownIn, owner.boosted); i++) for (const c of companions) c.update(NO_INPUT, null, ANYWHERE);
      for (const [c, around] of kept) keepAround(c, bolt, around, this.scale);
      this.keepOnHands(shot, owner, onHands, firedIn);
      // the thrower draws the band to it, if its state has one (combat/band.ts)
      if (beam) owner.beamReaches(bolt.x);
      // one that lives through his move strikes through his boost, as it grows: the boost's end would throw his shot after it
      // one that reaches a brace now grinds on it from the next frame, not blocked whole
      const met = braced.has(shot) || this.touchesBrace(shot) || (halted && !(thrownIn && owner.boosted > 0)) ? null : landBlow(bolt, foe, impact);
      if (met) halted = true;
      // still in a state that lives through his move: one already flying free (Buu's sphere thrown) lands as any shot
      if (met && landsHeld(thrownIn, bolt.endsWithMove)) owner.landedShot();
      if (met) hits.push({ result: met, foe });
      // countered, the shot flies on at no one, and the shooter stops for the counter's pause, then is held by it
      if (met?.countered) owner.freeze(foe.counterPause);
      const result = met?.countered ? null : met;
      // one blow between them ($0F:E0D7): the set's others are spent with it, the next set armed afresh
      if (result && bolt.sharesBlow) for (const other of this.live) if (other !== shot && other.name === name && other.owner === owner) other.bolt.markHit();
      // the pause is the whole game's ($30B2): his hand stops too, as a blast of his lasts 65 frames on a hit and 56 without
      const opened = result && !result.blocked && bolt.opens;
      if (result && !opened) owner.freeze(bolt.attackHitstop);
      if (opened) owner.opensScene(opened);
      // up until the scene's light takes the same circle next frame: the slot goes and his `37` comes with nothing between
      if (opened && bolt.ballNow > 0) owner.showThrownBall({ x: bolt.x, y: bolt.y, radius: bolt.ballNow });
      // strayed too far from the screen's middle, off a side or the top ($0F:B47D)
      const stranded = objectGone(bolt.x, bolt.y, view);
      // and is gone the moment he leaves the move that put it out ($0F:BB51) — or is held, whose pose may stay that move's
      const orphaned = thrownIn !== null && bolt.endsWithMove !== undefined && leftMove(thrownIn, owner.animation, owner.isHeld);
      // down on its floor: its burst where it is, as the original rewrites the slot ($0F:BB05)
      const floored = bolt.burstsAbove !== undefined && bolt.hasLanded;
      const burst = bolt.attackBurst;
      if (floored && !result && burst && bolt.landsAs.length === 0) {
        impact.effects.spawn(bolt.onFloor.burst ?? burst, bolt.x, bolt.y + (bolt.burstsBelow ?? 0) * this.scale);
        if (bolt.onFloor.sound) foe.sound(bolt.onFloor.sound);
        else if (bolt.burstsBelow !== undefined) foe.sound(bolt.attackSounds.hit);
      }
      if (floored && !result) {
        for (const next of bolt.landsAs) {
          owner.spawnAdded();
          this.spawn({ spawn: next, x: bolt.x, y: owner.groundY, facing: bolt.facing, size: 1, with: [], beam: false }, owner, foe);
        }
      }
      if (bolt.expired && !result && bolt.burstsAtEnd && burst) {
        impact.effects.spawn(burst, bolt.x, bolt.y);
        foe.sound(bolt.attackSounds.hit);
      }
      if ((result && !bolt.outlivesHit) || floored || stranded || orphaned || bolt.expired) {
        // the scene it opens draws on the same circle at once: no ball left to fade (`$0F:A417`)
        if (result && !opened && bolt.ballNow > 0) this.fading.push({ owner, x: bolt.x, y: bolt.y, radius: bolt.ballNow });
        const why = result ? "hit" : floored ? "floored" : stranded ? "strayed" : orphaned ? "orphaned" : "expired";
        this.remove(shot, `${why}) at x ${Math.round(bolt.x)}, screen x ${Math.round(bolt.x - view.x)}`);
      }
    }
    this.fadeBalls();
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const c = this.leaving[i];
      if (!paused) c.update(NO_INPUT, null, ANYWHERE);
      if (c.finished) {
        c.view.destroy({ children: true });
        this.leaving.splice(i, 1);
      }
    }
    return hits;
  }

  /**
   * The same bolt held at his hands, living through his move, is the one he
   * now throws: gone as it goes — Mr. Buu's ball, not left a moment beside
   * the one flying (owner, 2026-12-05).
   */
  private throwHeld(name: string, owner: Entity): Live | undefined {
    const held = this.live.filter((s) => thrownOver(s, name, owner));
    for (const shot of held) this.remove(shot, "thrown)");
    return held[0];
  }

  /**
   * Shots of the two fighters whose hit boxes touch (`shotsMeet.ts`): a point
   * off both as each step falls due, the hit's sound and spark between them,
   * and one worn to nothing bursts and is gone. Each still grinding, with the
   * one it grinds against.
   */
  private grind(impact: BlowContext): Map<Live, Live> {
    const touching: [Live, Live][] = [];
    const where = new Map<Live, { x: number; y: number }>();
    for (const [i, a] of this.live.entries()) {
      for (const b of this.live.slice(i + 1)) {
        if (a.owner === b.owner || !meets(a.bolt) || !meets(b.bolt)) continue;
        const met = contact({ boxes: a.bolt.boxes("hit"), at: a.bolt.placement }, { boxes: b.bolt.boxes("hit"), at: b.bolt.placement });
        if (!met) continue;
        touching.push([a, b]);
        where.set(a, { x: met.x + met.w / 2, y: met.y + met.h / 2 });
      }
    }
    for (const [a, b] of this.grinding.step(touching)) {
      const at = where.get(a)!;
      [a.bolt.strength.left, b.bolt.strength.left] = afterStep(a.bolt.strength.left, b.bolt.strength.left);
      a.foe.sound(a.bolt.attackSounds.hit);
      impact.effects.spawn(a.bolt.attackFx, at.x, at.y);
      logEvent(`bolts ${a.name} and ${b.name} grind: ${a.bolt.strength.left} and ${b.bolt.strength.left} left`);
    }
    this.burstWorn(impact);
    const against = new Map<Live, Live>();
    for (const [a, b] of this.grinding.grindingNow()) {
      if (!this.live.includes(a) || !this.live.includes(b)) continue;
      if (!against.has(a)) against.set(a, b);
      if (!against.has(b)) against.set(b, a);
    }
    return against;
  }

  /**
   * Shots on a fighter bracing in a Smash's charge, or in a move that meets
   * shots, whose box reaches his body: each held there and worn a point a
   * step for his ki and half the point's damage (`bracedStep`, `braceToll`), all of it once he has no ki, the guard's
   * sound and spark at each; the move slowed meanwhile. Once he lets go, it is
   * let go and lands as any shot, for what is left.
   */
  private grindOnBraces(impact: BlowContext): Set<Live> {
    const touching: [Live, Live][] = [];
    const where = new Map<Live, { x: number; y: number }>();
    for (const shot of this.live) {
      const met = this.touchesBrace(shot);
      if (!met) continue;
      touching.push([shot, shot]);
      where.set(shot, { x: met.x + met.w / 2, y: met.y + met.h / 2 });
    }
    for (const [shot] of this.onBraces.step(touching)) {
      const step = bracedStep(shot.foe.kiLeft, shot.bolt.strength.left);
      const whole = shot.bolt.attackDamage;
      shot.foe.setKi(step.ki);
      shot.bolt.strength.left = step.left;
      // of the point's share of the shot's damage, what it would have dealt: worn, the shot deals that much less
      shot.foe.bleed(braceToll(whole - shot.bolt.attackDamage, !step.bleeds));
      const at = where.get(shot) ?? { x: shot.bolt.x, y: shot.bolt.y };
      const noise = shot.bolt.attackSounds;
      shot.foe.sound(noise.block ?? noise.hit);
      impact.effects.spawn(shot.bolt.attackGuardFx, at.x, at.y);
      logEvent(`bolt ${shot.name} grinds on a brace: ${shot.bolt.strength.left} left, ${Math.round(shot.foe.kiLeft)} ki, ${shot.foe.health} health`);
    }
    this.burstWorn(impact);
    this.ahead = new Map(this.live.map((shot) => [shot, aheadOf(shot)]));
    const held = new Set(this.onBraces.grindingNow().map(([shot]) => shot).filter((shot) => this.live.includes(shot) && braces(shot)));
    // a move that meets shots goes on slowed while one grinds on it, as the stronger of two shots
    const slowed = new Set([...held].map((shot) => shot.foe).filter((foe) => foe.meetsShots !== undefined));
    for (const foe of this.slowed) if (!slowed.has(foe)) foe.slowedTo = 1;
    for (const foe of slowed) foe.slowedTo = SLOWED_TO;
    this.slowed = slowed;
    return held;
  }

  /** Every shot worn to nothing bursts where it is and is gone. */
  private burstWorn(impact: BlowContext): void {
    for (const shot of [...this.live]) {
      if (shot.bolt.strength.full === 0 || shot.bolt.strength.left > 0) continue;
      const burst = shot.bolt.attackBurst;
      if (burst) impact.effects.spawn(burst, shot.bolt.x, shot.bolt.y);
      this.remove(shot, `met) at x ${Math.round(shot.bolt.x)}`);
    }
  }

  /** Where a shot that can meet reaches the body of a foe who braces — or the blow of a move that meets shots — or went through it since the last frame at its height; null where neither. */
  private touchesBrace(shot: Live): WorldRect | null {
    // one that eats shots is not worn on a body: it is blocked or lands as ever
    if (!meets(shot.bolt) || !braces(shot) || shot.bolt.strength.left === Infinity) return null;
    // a move that meets shots as a shot meets them with all of him: Freeza flies his Headbutt with no body to
    // hit, and the last pose before it has only his push boxes
    const body = shot.foe.meetsShots ? [...shot.foe.boxes("hit"), ...shot.foe.boxes("hurt"), ...shot.foe.boxes("push")] : shot.foe.boxes("hurt");
    const met = contact({ boxes: shot.bolt.boxes("hit"), at: shot.bolt.placement }, { boxes: body, at: shot.foe.placement });
    if (met || !wentThrough(this.ahead.get(shot), aheadOf(shot))) return met;
    const at = body.map((b) => boxToWorld(b, shot.foe.placement)).find((r) => shot.bolt.y >= r.y && shot.bolt.y <= r.y + r.h);
    return at ?? null;
  }

  /** A bolt out of the world, its companions let go; `why` closes the log's bracket. */
  private remove(shot: Live, why: string): void {
    logEvent(`bolt ${shot.name} gone (${why}`);
    shot.bolt.view.destroy({ children: true });
    for (const c of shot.companions) this.release(c);
    this.live.splice(this.live.indexOf(shot), 1);
    if (shot.beam) shot.owner.beamReaches(null);
    shot.owner.spawnEnded();
  }

  /** One step of each ball a hit let go: where it was, through the hit's pause too (Mightiness Bomber, `$2A:A597`). */
  private fadeBalls(): void {
    this.fading = this.fading.filter((ball) => {
      ball.radius = nextRadius(ball.radius, undefined, 0);
      ball.owner.showThrownBall(ball.radius > 0 ? ball : null);
      return ball.radius > 0;
    });
  }

  /** A companion whose bolt is gone: into its way out if it has one, else gone now. */
  /** A base on its owner's hands, where he is now; let go once he leaves the move that fired it. */
  private keepOnHands(shot: Live, owner: Entity, onHands: Live["onHands"], firedIn: readonly string[]): void {
    if (onHands.size === 0) return;
    if (leftMove(firedIn, owner.animation)) {
      for (const c of onHands.keys()) this.release(c);
      shot.companions = shot.companions.filter((c) => !onHands.has(c));
      onHands.clear();
      return;
    }
    for (const [c, { ahead, down }] of onHands) {
      c.x = owner.x + ahead * c.facing;
      c.y = c.groundY = owner.y + down;
    }
  }

  private release(c: Entity): void {
    const out = c.releaseState;
    if (out && c.forceState(out)) this.leaving.push(c);
    else c.view.destroy({ children: true });
  }

  render(showBoxes: boolean): void {
    for (const { bolt, companions } of this.live) for (const e of [bolt, ...companions]) e.render(showBoxes);
    for (const c of this.leaving) c.render(showBoxes);
  }

  /** Sweep away whatever is still in the air when the scene ends. */
  destroy(): void {
    for (const { bolt, owner, companions } of this.live) {
      for (const e of [bolt, ...companions]) e.view.destroy({ children: true });
      owner.spawnEnded();
    }
    for (const c of this.leaving) c.view.destroy({ children: true });
    this.live.length = 0;
    this.leaving.length = 0;
  }
}

/**
 * A shot that can meet another: it has strength left and a blow still to land — or a
 * strength of its own though it hurts for nothing: one that eats shots, one that
 * opens a scene (Gotenks's volleyball).
 */
function meets(bolt: Entity): boolean {
  return bolt.strength.left > 0 && bolt.canHit && (bolt.attackDamage > 0 || bolt.strength.own === true);
}

/** Whether his foe braces in a Smash's charge, or is in a move that meets shots, alive and able to be touched: without ki he pays in health. */
function braces(shot: Live): boolean {
  return (shot.foe.bracing || shot.foe.meetsShots !== undefined) && shot.foe.health > 0 && !shot.foe.invulnerable;
}

/** How far ahead of a shot, the way it flies, its foe stands. */
function aheadOf(shot: Live): number {
  return (shot.foe.x - shot.bolt.x) * shot.bolt.facing;
}
