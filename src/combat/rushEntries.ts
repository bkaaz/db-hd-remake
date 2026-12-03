import type { StateDef, Transition } from "../entity/states";

/**
 * The ways into the rush from outside it, written into the states a press
 * starts from — what `withRush` lays over the common states, so a rush the
 * panel tries has them exactly as the one on disk. Each is taken out before
 * it is put back, so a slot no longer picked leaves no way in behind.
 *
 * Pure: plain data in and out.
 */

/** The ki charge's states: a direction + Smash out of them is an ender's (`withCharge` makes those), never back + Smash's own move. */
export const KI_CHARGE = ["charge_start", "charge"];

/** A way in as it reads without its rest (`restIn`), so one already resting is still known for what it is. */
export const bare = (t: Transition): string => [t.when].flat().filter((w) => !w.startsWith("!resting")).join();

/** A direction held alone, as the specials ask for one (`combat.md`, The buttons). */
export type Aim = "back" | "fwd" | "down";

/** Smash with `aim` held: down-back is back, never down (owner, 2026-12-01); down-forward neither. */
export function aimed(aim: Aim): string[] {
  const others = aim === "down" ? ["!held:fwd", "!held:back"] : aim === "back" ? ["!held:up"] : ["!held:down", "!held:up"];
  return [`held:${aim}`, ...others, "pressed:smash"];
}

/**
 * Every way into a new attack waits out the rest (`combat/attackRest.ts`;
 * owner, 2026-11-29/30), as `asks` says by its target: each attack only the
 * rest after itself (`!resting:<name>` — A1 the rush's, a Smash its own), so
 * any other follows at once. A cancel inside the rush is no new attack.
 */
export function restIn(states: Record<string, StateDef>, asks: Readonly<Record<string, string>>): void {
  for (const [name, def] of Object.entries(states)) {
    const was = def.transitions ?? [];
    const transitions = was.map((t) => {
      const when = [t.when].flat();
      const ask = asks[t.to];
      return ask && !when.includes("cancelable") && !when.includes(ask) ? { ...t, when: [...when, ask] } : t;
    });
    if (transitions.some((t, i) => t !== was[i])) states[name] = { ...def, transitions };
  }
}

/**
 * The way into A1c, where Attack starts A1: the same press with the opponent
 * close, ahead of it.
 */
export function closeIn(states: Record<string, StateDef>, close: string, picked: boolean): void {
  // its rest (`restIn`) is put back after, so a way in already resting is still A1's
  const asksA1 = (t: Transition) => t.to === "rush_1" && bare(t) === "pressed:attack";
  rewrite(states, (t) => t.to === close, (t) => (picked && asksA1(t) ? [{ when: ["pressed:attack", "close:attack"], to: close }] : []));
}

/**
 * A direction + Smash into its ender wherever Smash alone starts a blow on
 * the ground — the standing `smash` and the crouching one alike, ahead of it
 * (owner, 2026-11-25). `enders` are every ender's name, picked or not.
 *
 * While its ender rests, the same press stays where he is and is spent
 * (owner, 2026-12-03): it would fall through to Smash alone, which asks no
 * direction, and back + S played plain S.
 */
export function aimsIn(states: Record<string, StateDef>, aims: [to: string, aim: Aim][], enders: readonly string[]): void {
  const plain = (t: Transition) => bare(t) === "pressed:smash" && (t.to === "smash" || t.to === "crouch_b");
  const shapes = (["back", "fwd", "down"] as const).map((a) => aimed(a).join());
  // only where Smash alone starts a blow, and only into an ender: back + Smash
  // in the air is a special of his own, the ki charge's are `withCharge`'s
  const owns = (def: StateDef) => (def.transitions ?? []).some(plain);
  const resting = (t: Transition) => [t.when].flat().some((w) => w.startsWith("resting:"));
  rewrite(
    states,
    (t, name) => (enders.includes(t.to) && shapes.includes(bare(t))) || (t.to === name && resting(t)),
    // the ki charge's directions are `withCharge`'s, its own enders' to rest
    (t, name) => (plain(t) ? aims.flatMap(([to, aim]) => [{ when: aimed(aim), to }, ...(KI_CHARGE.includes(name) ? [] : [{ when: [...aimed(aim), `resting:${to}`], to: name }])]) : []),
    owns,
  );
}

/** Frames after Attack or Smash alone starts its blow that the other button still makes the pair a throw. */
const PAIR_FRAMES = 3;

/**
 * The throw is Attack + Smash together (owner, 2026-11-26), and two keys are
 * seldom down on one frame: the other one a frame or two late turns the blow
 * the first started into the throw — A1, A1c or Smash alone, the opponent in
 * reach. None where he has no throw.
 */
export function throwIn(states: Record<string, StateDef>): void {
  const late = (button: string): Transition => ({ when: ["grab", `pressed:${button}`, `!frames:${PAIR_FRAMES}`], to: "throw" });
  const isLate = (t: Transition) => t.to === "throw" && [t.when].flat().includes(`!frames:${PAIR_FRAMES}`);
  for (const [name, other] of [["rush_1", "smash"], ["rush_1_close", "smash"], ["smash", "attack"]] as const) {
    const def = states[name];
    if (!def) continue;
    const rest = (def.transitions ?? []).filter((t) => !isLate(t));
    states[name] = { ...def, transitions: states.throw ? [late(other), ...rest] : rest };
  }
}

/** Every state `within` takes, with the transitions `gone` says taken out and those `ahead` makes put before each that is left; both told the state's name. */
function rewrite(
  states: Record<string, StateDef>,
  gone: (t: Transition, name: string) => boolean,
  ahead: (t: Transition, name: string) => Transition[],
  within: (def: StateDef) => boolean = () => true,
): void {
  for (const [name, def] of Object.entries(states)) {
    if (!within(def)) continue;
    const was = def.transitions ?? [];
    const transitions = was.filter((t) => !gone(t, name)).flatMap((t) => [...ahead(t, name), t]);
    if (JSON.stringify(transitions) !== JSON.stringify(was)) states[name] = { ...def, transitions };
  }
}
