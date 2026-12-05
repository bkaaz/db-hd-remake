import { combo, ROUTES, routeNamed, type RouteName } from "./combo";
import { gap, grab, guard, jumpIn, jumpUp, rush, special, sweep, wait, walk, charge, counter, chase, type Plan } from "./plans";
import type { Random } from "./random";
import type { Sight } from "./sight";

/**
 * An AI script: the AI's plans in an order written down, each begun once the
 * fight shows what it waits for — `"reach: combo chase 2"`, `"hit: counter
 * reeling 12"`, `"60"`, `"loop"`. The dummy's timeline cannot wait for
 * anything (`debug/dummy.ts`); this waits on what the AI sees, so a check
 * plays the same however the engine's timings move. The slots are
 * `data/ai-scripts.json`'s, Claude's to write (owner, 2026-11-28).
 */

/**
 * What a step waits for. Of him: in `reach` or `far`, a `blow` begun, sent
 * flying (`flies`), gone in a `vanish`, `free` or `lying`. Of itself: a `hit`
 * taken, `sent` flying. `blow`, `hit`, `flies`, `vanish` and `sent` happen;
 * the rest hold.
 */
const WHEN = ["reach", "far", "blow", "hit", "flies", "vanish", "sent", "free", "lying"] as const;
type When = (typeof WHEN)[number];

/** Within a rush's reach, in world px — `choose.ts`'s. */
const REACH = 56;

interface Step {
  text: string;
  when: When | null;
  /** The plan it begins, or `loop` back to the first step. */
  act: ((r: Random) => Plan) | "loop";
  /** A plan a reeling body may begin: a counter, a guard. */
  answers: boolean;
}

export class Script {
  private at = 0;
  /** What happened since the step began waiting: an event is kept until it is used. */
  private seen = new Set<When>();
  private was: Sight | null = null;

  private constructor(private readonly steps: Step[]) {}

  /** A script from its steps, or what is wrong with the first that does not read. */
  static from(steps: (string | number)[]): Script | string {
    const parsed: Step[] = [];
    for (const raw of steps) {
      const step = parse(String(raw).trim());
      if (typeof step === "string") return `"${raw}": ${step}`;
      parsed.push(step);
    }
    return parsed.length ? new Script(parsed) : "a script needs a step";
  }

  /** Every frame: what has happened, for a step that waits on it. */
  see(s: Sight): void {
    const was = this.was ?? s;
    if (s.foe.attacking && (!was.foe.attacking || s.foe.state !== was.foe.state)) this.seen.add("blow");
    if (s.me.hits > was.me.hits) this.seen.add("hit");
    if (s.foe.chaseable && (!was.foe.chaseable || s.foe.state !== was.foe.state)) this.seen.add("flies");
    if (s.foe.gone && !was.foe.gone) this.seen.add("vanish");
    if (s.me.chaseable && (!was.me.chaseable || s.me.state !== was.me.state)) this.seen.add("sent");
    this.was = s;
  }

  /** The next step's plan, once what it waits for is there; null while it waits, or while `helpless` and it is no answer. */
  next(s: Sight, r: Random, helpless: boolean): { plan: Plan; text: string } | null {
    let step = this.steps[this.at];
    // past its last step it is done, and stands; a `loop` goes round again
    if (!step) return null;
    if (step.act === "loop") {
      this.at = 0;
      this.seen.clear();
      step = this.steps[0];
      if (step.act === "loop") return null;
    }
    if (helpless && !step.answers) return null;
    if (step.when && !this.holds(step.when, s)) return null;
    this.at++;
    this.seen.clear();
    return { plan: (step.act as (r: Random) => Plan)(r), text: step.text };
  }

  private holds(when: When, s: Sight): boolean {
    switch (when) {
      case "reach":
        return gap(s) < REACH;
      case "far":
        return gap(s) >= REACH;
      case "free":
        return !s.foe.attacking && !s.foe.reacting && !s.foe.lying;
      case "lying":
        return s.foe.lying;
      default:
        return this.seen.has(when);
    }
  }
}

/** `"when: what"` or `"what"`; a bare number waits that many frames. */
function parse(text: string): Step | string {
  const [head, tail] = text.includes(":") ? text.split(":").map((t) => t.trim()) : [null, text];
  if (head !== null && !WHEN.includes(head as When)) return `"${head}" is not something to wait for — ${WHEN.join(", ")}`;
  const when = head as When | null;
  if (tail === "loop") return { text, when, act: "loop", answers: false };
  const act = action(tail.split(/\s+/));
  if (typeof act === "string") return act;
  return { text, when, act, answers: /^(counter|guard)/.test(tail) };
}

/** A plan by its words, as the recording names it. */
function action([verb, ...rest]: string[]): ((r: Random) => Plan) | string {
  const n = (i: number, otherwise: number) => (rest[i] !== undefined && Number.isInteger(Number(rest[i])) ? Number(rest[i]) : otherwise);
  const dir = <T extends string>(options: readonly T[], otherwise: T): T => (options.includes(rest[0] as T) ? (rest[0] as T) : otherwise);
  if (Number.isInteger(Number(verb))) return () => wait(Number(verb));
  switch (verb) {
    case "wait":
      return () => wait(n(0, 30));
    case "approach":
      return () => walk("approach", "fwd", n(0, 120), (s) => gap(s) < REACH - 8);
    case "back":
      return () => walk("back off", "back", n(0, 30));
    case "rush":
      return () => rush(n(0, 3), (rest[1] ?? "none") as Parameters<typeof rush>[1]);
    case "combo": {
      const name = rest.slice(0, (ROUTES as readonly string[]).includes(rest.slice(0, 2).join(" ")) ? 2 : 1).join(" ") as RouteName;
      if (!ROUTES.includes(name)) return `"${name}" is not a route — ${ROUTES.join(", ")}`;
      const count = n(name === "back ki" ? 2 : 1, 1);
      return (r) => combo(...routeNamed(r, name, 2, count));
    }
    case "counter":
      return rest[0] === "reeling" ? () => counter(true, n(1, 12)) : () => counter(false, n(0, 0));
    case "guard":
      return () => guard(n(0, 30));
    case "chase":
      return () => chase(rest[0] === "down");
    case "special":
      return () => special(dir(["fwd", "back", "down", "none"] as const, "none"), rest[1] === "held" ? n(2, 30) : 0);
    case "sweep":
      return () => sweep();
    case "throw":
      return () => grab();
    case "jump":
      return rest[0] === "up" ? () => jumpUp() : () => jumpIn();
    case "charge":
      return () => charge(n(0, 60));
    default:
      return `"${verb}" is not a plan — wait, approach, back, rush, combo, counter, guard, chase, special, sweep, throw, jump, charge`;
  }
}
