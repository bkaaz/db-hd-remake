import type { Hands, Plan } from "./plans";
import type { Random } from "./random";
import type { Sight } from "./sight";

/**
 * Combos: a route of beats, each pressed only once the last one landed — a
 * rush that meets a guard stops at the first blow, as a player who confirms
 * his hits does. One table for every fighter (owner, 2026-11-28): a cancel a
 * fighter lacks simply does not come out, its press dropped by his buffer.
 */

/** One step of a route: a blow, a chase, or the special that ends it. */
type Beat =
  /** `button` pressed with `dirs` held, the button kept down `charge` frames — a Smash held charges. */
  | { blow: "attack" | "smash" | "blast"; dirs?: string[]; charge?: number }
  /** RB while he flies, until it is gone into the vanish; with down, the one over him. */
  | { chase: true; down?: boolean };

/** Frames a beat waits for its blow to land before the route is given up. */
const CONFIRM_WITHIN = 45;
/** Frames apart a chase's RB is pressed while he flies. */
const CHASE_EVERY = 3;
/**
 * Frames a Smash is held from its press: its charge begins only once it comes
 * out of the buffer, and a chase needs S1 at its first level at least.
 */
const S1_CHARGE = 30;
/** Frames into a beat before a hit counts as its own: a second hit of the blow before is not, its own comes later, out of the buffer. */
const OWN_HIT_AFTER = 6;
/** Ki a chase costs, and a special. */
const BAR = 10;

const rushOf = (n: number): Beat[] => Array.from({ length: n }, () => ({ blow: "attack" }) as const);

/** The routes, by name: what a script asks for (`ai/script.ts`). */
export const ROUTES = ["chase", "spike", "back ki", "kame", "plain"] as const;
export type RouteName = (typeof ROUTES)[number];

/** A route for what it can pay for: plainer the less ki it has. */
export function route(r: Random, ki: number): [name: string, beats: Beat[]] {
  const chases = Math.min(3, Math.floor((ki - 5) / BAR));
  const name = r.pick<RouteName>([
    ["chase", chases >= 1 ? 3 : 0],
    ["spike", ki >= BAR ? 1 : 0],
    ["back ki", ki >= BAR ? 1 : 0],
    ["kame", ki >= BAR ? 1 : 0],
    ["plain", 1],
  ]);
  return routeNamed(r, name, r.between(1, 3), name === "chase" ? r.between(1, chases) : 0);
}

/** `name`'s beats after a rush of `hits` blows; `chases` of them for the chase, 1 to 3. */
export function routeNamed(r: Random, name: RouteName, hits: number, chases = 1): [name: string, beats: Beat[]] {
  const rush = rushOf(hits);
  const s1: Beat = { blow: "smash", dirs: ["fwd"], charge: S1_CHARGE };
  const s3: Beat = { blow: "smash", dirs: ["down"] };
  switch (name) {
    case "chase":
      return [`chase ×${chases}`, [...rush, s1, ...Array.from({ length: chases }, () => ({ chase: true }) as const)]];
    case "spike":
      return ["spike", [...rush, s3, { chase: true, down: true }, ...rushOf(2)]];
    // the launcher, then back + Ki: his own special there (`combat.md`, The buttons)
    case "back ki":
      return ["back ki", [...rush, s3, { blow: "blast", dirs: ["back"] }]];
    case "kame":
      return ["kame", [...rush, { blow: "blast", dirs: ["fwd"] }]];
    case "plain":
      return ["plain", [...rush, r.pick<Beat>([[s1, 1], [s3, 1], [{ blow: "smash", dirs: ["back"] }, 1], [{ blow: "smash" }, 1]])]];
  }
}

/** A route played: each beat begun once the one before has landed, or the whole of it given up. */
export function combo(name: string, beats: Beat[]): Plan {
  let at = 0;
  let began = 0;
  let landed = -1;
  return {
    name: `combo ${name}`,
    at: (f, s) => {
      // a beat's first frames take in what the blow before still lands — but the first beat's own
      if (landed < 0 || (at > 0 && f - began < OWN_HIT_AFTER)) landed = s.landed;
      // the beat before landed: the next pressed now, kept in the buffer until its cancel
      if (f - began >= OWN_HIT_AFTER && s.landed > landed) {
        landed = s.landed;
        if (++at >= beats.length) return null;
        began = f;
      }
      if (f - began > CONFIRM_WITHIN) return null;
      return handsOf(beats[at], f - began, s);
    },
  };
}

function handsOf(beat: Beat, f: number, s: Sight): Hands {
  if ("chase" in beat) {
    if (s.me.gone || !s.foe.chaseable) return { hold: beat.down ? ["down"] : [] };
    return { hold: beat.down ? ["down"] : [], press: f % CHASE_EVERY === 0 ? ["boost"] : [] };
  }
  const dirs = beat.dirs ?? [];
  if (f === 0) return { hold: dirs, press: [beat.blow] };
  // the direction held while the press waits in the buffer: the ender is chosen as it comes out
  return { hold: [...dirs, ...(f < (beat.charge ?? 0) ? [beat.blow] : [])] };
}
