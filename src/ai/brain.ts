import type { WorldInput } from "../entity/entity";
import { choose, REACH } from "./choose";
import { combo, route } from "./combo";
import { chase, counter, gap, guard, inputOf, type Plan } from "./plans";
import { Random } from "./random";
import type { Script } from "./script";
import type { Sight } from "./sight";

/**
 * The AI: player two played by weighted chances over what it sees — a
 * sparring partner to find out how the fight plays, not a balanced opponent
 * (owner, 2026-11-28). It plays through the same buttons a player has
 * (`WorldInput`), never through the states, so it can do nothing a player
 * could not. Beside the dummy (`debug/dummy.ts`), never in it: the dummy is
 * repeatable because it never looks; this one looks, and is repeatable only
 * by its seed.
 *
 * It sees **him late and itself at once**: the opponent as he was `reaction`
 * frames ago, its own body as it is. Each thing that happens is rolled for
 * once, as it happens — a chance a frame would be near certainty in a second.
 */

/** How the AI plays: the settings' AI tab, and the address. Every weight is 0 to 100. */
export interface AiSetup {
  /** One seed, one run of choices. */
  seed: number;
  /** Frames from his doing something to its seeing it. */
  reaction: number;
  /** How often it goes in rather than waits. */
  aggression: number;
  /** How often a blow coming is guarded. */
  defence: number;
  /** How often a blow is countered — coming at it on its feet, or the next one while it reels. */
  counters: number;
  /** How often a body sent flying is chased (RB). */
  chase: number;
  /** How often it shoots from a distance. */
  specials: number;
  /** How often a rush goes on into a combo, each blow confirmed — the chase, a special — rather than a string thrown blind. */
  combos: number;
}

export const AI_STANDING: AiSetup = { seed: 1, reaction: 12, aggression: 50, defence: 50, counters: 30, chase: 50, specials: 30, combos: 50 };

/** Frames after a hit taken that a counter's guard may come, pause and all. */
const REEL_EARLIEST = 10;
const REEL_LATEST = 30;

/** How far past a rush's reach a spent blow of his is still punished: his blow carried him in. */
const PUNISH_REACH = 16;

/** Close enough that a blow of his is worth answering. */
const THREAT = 110;

export class Ai {
  private readonly random: Random;
  /** What it has seen, oldest first: the one `reaction` frames back is the one it acts on. */
  private readonly seen: Sight[] = [];
  private plan: Plan | null = null;
  private frame = 0;
  /** Last frame's sight, to tell what changed. */
  private last: Sight | null = null;

  constructor(
    private readonly setup: AiSetup,
    /** Told each plan as it is chosen, for the recording. */
    private readonly note: (text: string) => void = () => {},
    /** Its plans in a written order (`ai/script.ts`), in place of its own choosing; its reactions stay its setup's. */
    private readonly script: Script | null = null,
  ) {
    this.random = new Random(setup.seed);
  }

  /** One game frame of input, from the fight as it is now. */
  input(now: Sight): WorldInput {
    this.seen.push(now);
    while (this.seen.length > this.setup.reaction + 1) this.seen.shift();
    const s: Sight = { me: now.me, foe: this.seen[0].foe, landed: now.landed };
    this.react(s, this.last ?? s);
    this.last = s;
    this.script?.see(s);

    // reeling, falling, bouncing or down, nothing it presses counts but a counter's guard
    const helpless = now.me.stunned || now.me.reacting || now.me.lying;
    if (helpless && !this.answering()) this.plan = null;
    if (!this.plan && !now.me.attacking) this.next(s, helpless);

    let hands = this.plan?.at(this.frame++, s) ?? null;
    // a plan over: the next once its own blow is, or its presses would land in that blow's buffer
    if (this.plan && !hands) {
      this.plan = null;
      if (!now.me.attacking) this.next(s, helpless);
      // `next` may have begun one, which the narrowing above cannot know
      hands = (this.plan as Plan | null)?.at(this.frame++, s) ?? null;
    }
    return inputOf(hands, now.me.facing);
  }

  /** What happened since the last frame, each rolled for once. */
  private react(s: Sight, was: Sight): void {
    const chance = (weight: number) => this.random.chance(weight / 100);
    // a hit taken: the next blow of his string countered, guard pressed somewhere in the reel — past
    // the pause, where the next blow may come, as a reeling window lasts only a few frames
    if (s.me.hits > was.me.hits && chance(this.setup.counters)) return this.begin(counter(true, this.random.between(REEL_EARLIEST, REEL_LATEST)));
    // a blow of his begun — a new move while he attacks
    const blow = s.foe.attacking && (!was.foe.attacking || s.foe.state !== was.foe.state);
    if (blow && !s.me.stunned && !s.me.attacking && gap(s) < THREAT && !this.answering()) {
      if (chance(this.setup.counters)) return this.begin(counter(false, 0));
      if (chance(this.setup.defence)) return this.begin(guard());
    }
    // his blow spent close by — blocked or missed: punished as he recovers, the rush pressed into the guard's end
    const spent = s.foe.attacking && was.foe.canHit && !s.foe.canHit && !s.foe.gone;
    if (spent && !s.me.stunned && !s.me.attacking && gap(s) < REACH + PUNISH_REACH && chance(this.setup.aggression)) {
      return this.begin(combo(...route(this.random, s.me.ki)));
    }
    // walking into reach: a guard put up before his blow, which it could not see in time
    const nears = gap(s) < THREAT && gap(was) >= THREAT && !s.foe.attacking;
    if (nears && !s.me.attacking && !this.answering() && !this.comboing() && chance(this.setup.defence)) return this.begin(guard(this.random.between(15, 40)));
    // sent flying, by its blow or its last chase's — a combo chases on its own
    const flies = s.foe.chaseable && (!was.foe.chaseable || s.foe.state !== was.foe.state);
    if (flies && !this.comboing() && this.plan?.name.startsWith("chase") !== true && chance(this.setup.chase)) this.begin(chase(this.random.chance(0.25)));
  }

  /** In a combo, which goes on by what lands and nothing else. */
  private comboing(): boolean {
    return !!this.plan?.name.startsWith("combo");
  }

  /** In a plan that answers him — a guard or a counter — which a new blow does not replace. */
  private answering(): boolean {
    return !!this.plan && (this.plan.name.startsWith("guard") || this.plan.name.startsWith("counter"));
  }

  /** The script's next step once it is due, or a plan of its own choosing — never one while helpless but an answer. */
  private next(s: Sight, helpless: boolean): void {
    if (this.script) {
      const step = this.script.next(s, this.random, helpless);
      if (step) this.begin(step.plan, `step "${step.text}"`);
    } else if (!helpless) this.begin(choose(s, this.setup, this.random));
  }

  private begin(plan: Plan, why = ""): void {
    this.plan = plan;
    this.frame = 0;
    this.note(`AI ${plan.name}${why && ` — ${why}`}`);
  }
}
