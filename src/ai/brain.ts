import type { WorldInput } from "../entity/entity";
import { gap, grab, guard, inputOf, jumpIn, rush, sweep, wait, walk, type Plan } from "./plans";
import { Random } from "./random";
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
 * frames ago, its own body as it is.
 */

/** How the AI plays: the settings' AI tab, and the address. */
export interface AiSetup {
  /** One seed, one run of choices. */
  seed: number;
  /** Frames from his doing something to its seeing it. */
  reaction: number;
  /** 0 to 100: how often it goes in rather than waits. */
  aggression: number;
  /** 0 to 100: how often a blow coming is guarded. */
  defence: number;
}

export const AI_STANDING: AiSetup = { seed: 1, reaction: 12, aggression: 50, defence: 50 };

/** In reach of a rush's first blow, in world px. */
const REACH = 56;
/** Close enough that a blow of his is worth guarding. */
const THREAT = 110;
/** Beyond this he is far: walk in, or wait. */
const FAR = 150;

export class Ai {
  private readonly random: Random;
  /** What it has seen, oldest first: the one `reaction` frames back is the one it acts on. */
  private readonly seen: Sight[] = [];
  private plan: Plan | null = null;
  private frame = 0;
  /** He was attacking as last seen: a guard is chosen on the blow's first frame, once a blow. */
  private wasAttacking = false;

  constructor(
    private readonly setup: AiSetup,
    /** Told each plan as it is chosen, for the recording. */
    private readonly note: (text: string) => void = () => {},
  ) {
    this.random = new Random(setup.seed);
  }

  /** One game frame of input, from the fight as it is now. */
  input(now: Sight): WorldInput {
    this.seen.push(now);
    while (this.seen.length > this.setup.reaction + 1) this.seen.shift();
    const s: Sight = { me: now.me, foe: this.seen[0].foe };

    const blow = s.foe.attacking && !this.wasAttacking;
    this.wasAttacking = s.foe.attacking;
    if (blow && gap(s) < THREAT && !now.me.attacking && this.plan?.name !== "guard" && this.random.chance(this.setup.defence / 100)) this.begin(guard());
    // reeling, nothing it presses counts — but a guard held through it is up the moment he is free
    if (now.me.stunned && this.plan?.name !== "guard") this.plan = null;
    else if (!this.plan && !now.me.attacking) this.begin(this.choose(s));

    let hands = this.plan?.at(this.frame++, s) ?? null;
    // a plan over: the next once its own blow is, or its presses would land in that blow's buffer
    if (this.plan && !hands) {
      this.plan = null;
      if (!now.me.attacking) {
        this.begin(this.choose(s));
        hands = this.plan!.at(this.frame++, s);
      }
    }
    return inputOf(hands, now.me.facing);
  }

  private begin(plan: Plan): void {
    this.plan = plan;
    this.frame = 0;
    this.note(`AI ${plan.name}`);
  }

  /** The next thing to do, by how far he is and how eager it is. */
  private choose(s: Sight): Plan {
    const a = this.setup.aggression / 100;
    const r = this.random;
    const d = gap(s);
    // nothing lands on a body on the floor: wait for him to stand
    if (s.foe.lying) return wait(r.between(6, 16));
    if (d < REACH)
      return r.pick<() => Plan>([
        [() => rush(r.between(1, 4), r.pick([["fwd", 1], ["back", 1], ["down", 1], ["smash", 1], ["none", 1]] as const)), a],
        [() => sweep(), a * 0.3],
        [() => grab(), a * 0.2],
        [() => wait(r.between(10, 30)), (1 - a) * 0.6],
        [() => walk("back off", "back", r.between(10, 30)), (1 - a) * 0.6],
      ])();
    const closer = (to: number) => () => walk("approach", "fwd", r.between(30, 90), (seen) => gap(seen) < to);
    if (d < FAR)
      return r.pick<() => Plan>([
        [closer(REACH - 8), 0.4 + a],
        [() => jumpIn(), a * 0.4],
        [() => wait(r.between(10, 40)), 1 - a],
        [() => walk("retreat", "back", r.between(10, 30)), (1 - a) * 0.3],
      ])();
    return r.pick<() => Plan>([
      [closer(REACH - 8), 0.5 + a],
      [() => wait(r.between(20, 60)), (1 - a) * 0.5],
    ])();
  }
}
