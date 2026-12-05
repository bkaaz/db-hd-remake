import type { StateDef, StatesFile, Transition } from "../entity/states";

/**
 * X1, the fighter's forward + Ki — his beam (owner, 2026-12-01): found from
 * his own way in, so what every fighter's beam needs is computed, never
 * written by hand and never forgotten on the next one ported — its charge's
 * states and RB's boost of them (`entity/boost.ts`), and the rush's way into
 * it (`rushSlots.ts`). Pure: plain data in and out.
 */

/** Forward + Ki standing, as his `specials.json` asks for it. */
const ASKED = ["held:fwd", "!held:down", "!held:up", "pressed:blast"].join();

/** The ki RB costs over the beam's own, and what he must have to ask it: a bar, as the Smashes'. */
const BAR = 10;

const words = (t: Transition): string[] => [t.when].flat();
/** Ki let go of: released in the pose, or no longer held as it ends — Buu's, let go during the wind-up. */
const letGo = (t: Transition) => words(t).includes("released:blast") || words(t).includes("!held:blast");
const boosting = (t: Transition) => words(t)[0] === "held:boost";

/** The state forward + Ki starts standing, none where he has no such way in. */
export function beamOf(states: Record<string, StateDef>): string | undefined {
  return (states.idle?.transitions ?? []).find((t) => words(t).filter((w) => !w.startsWith("!resting")).join() === ASKED)?.to;
}

/** The way into his beam off a blow of the rush: forward + Ki once the blow may be cancelled. */
export function beamFrom(beam: string): Transition {
  return { when: ["cancelable", ...ASKED.split(",")], to: beam };
}

/**
 * The beam's charge: the states Ki let go of leaves, one into the next by
 * frames, and how many frames they take to the top — Goku's 20 + 12. A state
 * his file marks `charging` is one too: Gohan's pose held past the top, 8 more.
 */
export function chargeOf(states: Record<string, StateDef>, beam: string): { states: string[]; frames: number } {
  const held: string[] = [];
  let frames = 0;
  for (let name: string | undefined = windUp(states, beam); name && !held.includes(name); ) {
    const ways: Transition[] = states[name]?.transitions ?? [];
    if (!ways.some(letGo) && !states[name]?.charging) break;
    held.push(name);
    // on, the frames run out while Ki is still held
    const on: Transition | undefined = ways.find((t) => !letGo(t) && !boosting(t) && words(t).some((w) => w.startsWith("frames:")));
    frames += Number(words(on ?? { when: [], to: "" }).find((w) => w.startsWith("frames:"))?.slice("frames:".length) ?? 0);
    name = on?.to;
  }
  return { states: held, frames };
}

/**
 * The first state of the beam Ki may be let go of in, past a wind-up that
 * leads on by itself — Mr. Buu's Mightiness Bomber, its arm drawn back first.
 */
function windUp(states: Record<string, StateDef>, beam: string): string {
  const seen = new Set<string>();
  let name = beam;
  while (!seen.has(name)) {
    seen.add(name);
    const ways: Transition[] = states[name]?.transitions ?? [];
    if (ways.some(letGo) || states[name]?.charging || ways.length !== 1 || words(ways[0]).join() !== "animEnd") return name;
    name = ways[0].to;
  }
  return name;
}

/** `file` with his beam's charge marked and boosted: RB at its start plays it to the top, or lets the least go at once without the ki. */
export function withBeam(file: StatesFile): StatesFile {
  const beam = beamOf(file.states);
  if (!beam) return file;
  const charge = chargeOf(file.states, beam);
  // nothing timed to boost: a beam let go of at once
  if (charge.frames === 0) return file;
  const states = { ...file.states };
  for (const name of charge.states) states[name] = { ...states[name], charging: true };
  const start = charge.states[0];
  const first = states[start];
  const least = (first.transitions ?? []).find(letGo)!.to;
  states[start] = {
    ...first,
    boosts: { hold: "blast", frames: charge.frames, bar: BAR, needs: BAR },
    transitions: [{ when: ["held:boost", `!ki:${BAR}`], to: least }, ...(first.transitions ?? []).filter((t) => !boosting(t))],
  };
  return { ...file, states };
}
