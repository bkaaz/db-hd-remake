import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { StatesFile } from "../entity/states";
import { inTableOrder } from "../rom/entries";
import { generatedFighters } from "../rom/fighterStates";
import { chainLinks, stoppedAdvantage, type AnimSteps } from "./chains";
import { REACH_FOE, rushReach, thrownPast, type ReachAnim } from "./rushReach";
import { withHitTypes } from "./hitTypes";
import { aimed } from "./rushEntries";
import { AIMS, CLOSE, DEFAULT_STEP, ENDERS, PLAIN, RUSH, SLOTS, withRush, type BlowAnim, type RushFile } from "./rushSlots";
import { withCharge } from "./smashCharge";

/**
 * The rush on every fighter's data as it stands (`combat.md`, The buttons):
 * each made by `npm run states` of his `rush.json`. What the owner has
 * accepted of it plays as a combo; the rest is a placeholder to pick over.
 */

const read = <T>(name: string, file: string): T => JSON.parse(readFileSync(`data/entities/${name}/${file}`, "utf8")) as T;
/** His command table's moves, none where he has no commands.json. */
const commandsOf = (name: string) =>
  existsSync(`data/entities/${name}/commands.json`) ? read<{ commands: { move: string }[] }>(name, "commands.json").commands.map((c) => ({ move: parseInt(c.move, 16) })) : [];

function fighter(name: string) {
  const states = withHitTypes(read<StatesFile>(name, "states.json"));
  const anims = read<Record<string, AnimSteps>>(name, "animations.json");
  const { hitstun } = read<{ hitstun: number }>(name, "attributes.json");
  // the rush's own links, slot to slot: a special off one of them is out of it
  // Smash alone is no link of the rush: its way in is its own
  const linked: readonly string[] = SLOTS.filter((s) => s !== PLAIN);
  const links = chainLinks(states, anims, hitstun).filter((l) => linked.includes(l.from) && linked.includes(l.to));
  return { states, links, rush: read<RushFile>(name, "rush.json") };
}

/** Where a state goes, as `when>to`. */
const exits = (states: StatesFile, name: string): string[] =>
  (states.states[name]?.transitions ?? []).map((t) => `${[t.when].flat().join("+")}>${t.to}`);

/** A depth's own ways on: Attack down the line, and off every blow but the line's last each ender a direction asks for (owner, 2026-11-29). */
function ownWay(from: string, to: string, goesOn: boolean): boolean {
  const depth = from === CLOSE ? 0 : RUSH.indexOf(from as (typeof RUSH)[number]);
  return to === RUSH[depth + 1] || (goesOn && (ENDERS as readonly string[]).includes(to));
}

/** The links the owner has accepted as combos (2026-11-25): Goku's own ways on, Freeza's Attack line; Gohan's own ways on (2026-11-26). */
const ACCEPTED: Record<string, (from: string, to: string, goesOn: boolean) => boolean> = {
  goku: ownWay,
  gohan: ownWay,
  freeza: (from, to, goesOn) => ownWay(from, to, goesOn) && to.startsWith("rush_"),
};

describe.each(generatedFighters())("%s's rush", (name) => {
  const { states, links, rush } = fighter(name);
  /** Where a direction + Smash goes: back + Smash his own move where he has one (`back`), S2 where not. */
  const target = (e: (typeof ENDERS)[number]): string => (e === "smash_2" && rush.back ? rush.back : e);

  it("opens from standing: Attack into rush_1, Smash into smash, a direction + Smash into its ender", () => {
    // A1 waits out any rest (`!resting`), a Smash only its own (`!resting:<name>`)
    const smash = ENDERS.map((e) => `${aimed(AIMS[e]).join("+")}+!resting:${target(e)}>${target(e)}`);
    const alone = "pressed:smash+!resting:smash>smash";
    expect(exits(states, "idle")).toEqual(expect.arrayContaining(["pressed:attack+!resting:rush>rush_1", ...smash, alone]));
    const idle = exits(states, "idle");
    for (const s of smash) expect(idle.indexOf(s)).toBeLessThan(idle.indexOf(alone));
  });

  it("takes down + Smash crouching into S3, ahead of the crouching blow", () => {
    const crouch = exits(states, "crouch");
    expect(crouch.indexOf(`${aimed("down").join("+")}>smash_3`)).toBeLessThan(crouch.indexOf("pressed:smash>crouch_b"));
  });

  it("sweeps on down + Attack, every fighter's crouching Smash, and nothing leads to the crouching Attack's uppercut", () => {
    expect(exits(states, "crouch")).toContain("pressed:attack>crouch_b");
    expect(Object.values(states.states).flatMap((d) => d.transitions ?? []).filter((t) => t.to === "crouch_y")).toEqual([]);
  });

  it("leaves every depth on Smash for the ender a direction asks for, any of them", () => {
    const line = RUSH.filter((_, i) => RUSH.slice(0, i + 1).every((r) => rush.picks[r]));
    const enders = ENDERS.filter((e) => target(e) === e);
    for (const slot of line) expect(new Set(links.filter((l) => l.from === slot && l.on === "smash").map((l) => l.to))).toEqual(new Set(enders));
    // his own back + Smash off every blow too, a way out of the rush rather than a link of it
    if (rush.back) for (const slot of line) expect(exits(states, slot)).toContain(`cancelable+${aimed("back").join("+")}>${rush.back}`);
  });

  it("is what withRush and withCharge make of his rush.json, made again: nothing of it by hand", () => {
    const anims = read<Record<string, BlowAnim>>(name, "animations.json");
    const { hitstun } = read<{ hitstun: number }>(name, "attributes.json");
    const disk = read<StatesFile>(name, "states.json");
    const foe = name === REACH_FOE ? undefined : { states: withHitTypes(read<StatesFile>(REACH_FOE, "states.json")), anims: read<Record<string, ReachAnim>>(REACH_FOE, "animations.json") };
    const rushed = withRush(disk, anims, hitstun, rush.picks, rush.step ?? DEFAULT_STEP, rush.back, foe);
    const charged = (rush.charge ?? []).reduce((f, c) => (typeof c === "string" ? withCharge(f, anims, c) : withCharge(f, anims, c.ender, c)), rushed);
    // his commands' entries put back in the table's order, as `npm run states` does last (`rom/compose.ts`)
    expect(inTableOrder(charged, commandsOf(name))).toEqual(disk);
  });

  it("leaves no advantage if it stops before its last blow: no loop back into A1 (audit 2026-11-29, §10)", () => {
    const anims = read<Record<string, AnimSteps>>(name, "animations.json");
    const { hitstun } = read<{ hitstun: number }>(name, "attributes.json");
    const line = RUSH.filter((_, i) => RUSH.slice(0, i + 1).every((r) => rush.picks[r]));
    const stops = [...line.slice(0, -1), ...(line.length > 1 && rush.picks[CLOSE] ? [CLOSE] : [])];
    const left = stops
      .filter((s) => !states.states[s].transitions?.some((t) => t.when === "animEnd" && t.to !== "idle"))
      .map((s) => [s, stoppedAdvantage(states.states[s], anims[states.states[s].anim], hitstun)])
      .filter(([, n]) => (n as number) > 0);
    expect(left).toEqual([]);
  });

  it("reaches him with every blow of the line, the next press as late as its window allows (owner, 2026-11-29)", () => {
    const line = RUSH.filter((_, i) => RUSH.slice(0, i + 1).every((r) => rush.picks[r]));
    const side = (who: string) => ({ states: withHitTypes(read<StatesFile>(who, "states.json")), anims: read<Record<string, ReachAnim>>(who, "animations.json") });
    const { hitstun } = read<{ hitstun: number }>(name, "attributes.json");
    const short = rushReach(side(name), side(REACH_FOE), line, hitstun).filter((r) => r.margin < 0);
    expect(short).toEqual([]);
  });

  it("throws him past A1's reach with the line's last blow: a finished rush ends in neutral (audit 2026-11-29, §10.2)", () => {
    const line = RUSH.filter((_, i) => RUSH.slice(0, i + 1).every((r) => rush.picks[r]));
    const side = (who: string) => ({ states: withHitTypes(read<StatesFile>(who, "states.json")), anims: read<Record<string, ReachAnim>>(who, "animations.json") });
    const { hitstun } = read<{ hitstun: number }>(name, "attributes.json");
    const { gravity } = read<{ gravity: number }>("goku", "attributes.json");
    const past = thrownPast(side(name), side(REACH_FOE), line, hitstun, gravity);
    if (past !== null) expect(past).toBeGreaterThan(0);
  });

  it("has the homing dash and the dash away: RB or a double tap with a direction, flown for ki, the free dash without (owner, 2026-11-30)", () => {
    const idle = exits(states, "idle");
    for (const way of ["pressed:boost+held:fwd>dash_home", "held:fwd+pressed:dash>dash_home", "pressed:boost+held:back>dash_away", "held:back+pressed:dash>dash_away"]) expect(idle).toContain(way);
    expect(exits(states, "dash_home")).toEqual(["frames:8>dash_home_fly", "frames:8>dash_fwd"]);
    expect(exits(states, "dash_away")).toEqual(["frames:4>dash_away_fly", "frames:4>dash_back"]);
    expect([states.states.dash_home_fly?.cost, states.states.dash_away_fly?.cost]).toEqual([5, 5]);
    // Smash in its flight is S1 on arrival, the flight the same (owner, 2026-11-30)
    expect(exits(states, "dash_home_fly")[0]).toBe("pressed:smash+!resting:smash_1>dash_home_fly_s");
    // S1 waits out its own rest as every way into it does; resting, the stop as the plain dash's
    expect(exits(states, "dash_home_fly_s")[0]).toBe("arrived+!resting:smash_1>smash_1");
    expect(exits(states, "dash_home_fly_s")).toContain("arrived>idle");
    expect(states.states.dash_home_fly_s?.rush).toEqual(states.states.dash_home_fly?.rush);
    expect(states.states.dash_home_fly_s?.cost).toBeUndefined();
    const fly = states.states.dash_home_fly;
    expect(fly?.rush?.stop).toBeGreaterThan(0);
    expect(exits(states, "dash_home_fly")).toContain("arrived>idle");
  });

  it("has the dash after a body in flight: RB + forward where a vanish is, flown fast on the floor, him held still on arrival", () => {
    expect(states.states.dash_chase_fly?.rush?.speed).toBeGreaterThan(states.states.dash_home_fly?.rush?.speed ?? 0);
    expect(exits(states, "dash_chase_fly")).toContain("arrived>dash_chase_arrive");
    expect(states.states.dash_chase_arrive?.freezesFoe).toBe(8);
    // pressed early it waits until he has flown off: a dash begun close arrives before he has gone
    const flies = (states.states.dash_chase?.transitions ?? []).filter((t) => t.to === "dash_chase_fly").map((t) => [t.when].flat().join("+"));
    expect(flies).toEqual(["frames:4+flown:12", "frames:4+landing", "frames:4+!flown:1"]);
    // higher than his own jump, along the floor to right under him, never past: not turned round
    expect(states.states.dash_chase?.transitions?.[0]).toEqual({ when: ["frames:4", "flown:12", "high"], to: "dash_chase_under" });
    const under = states.states.dash_chase_under;
    expect(under?.rush?.stop).toBeLessThan(states.states.dash_chase_fly?.rush?.stop ?? 0);
    expect(under?.rush?.stop).toBeGreaterThan(0);
    expect(under?.transitions?.find((t) => t.when === "arrived")?.to).toBe("dash_chase_arrive");
    // their windows read buttons from their second frame: the press that began one does not begin another
    for (const name of ["dash_home", "dash_away", "dash_chase"]) expect(states.states[name]?.inputsOf).toEqual({ state: "idle", only: "buttons", from: 1 });
    // asked where a vanish is: none for a fighter with no chase yet
    const vanishes = Object.values(states.states).some((d) => d.vanishes);
    expect(exits(states, "idle").some((e) => e.startsWith("flown:1+pressed:boost+held:fwd") && e.endsWith(">dash_chase"))).toBe(vanishes);
  });

  it("plays what the owner accepted as a combo: the latest press still lands inside the hitstun", () => {
    const accepted = ACCEPTED[name] ?? (() => false);
    const goesOn = (from: string) => links.some((l) => l.from === from && l.to.startsWith("rush_"));
    expect(links.filter((l) => accepted(l.from, l.to, goesOn(l.from)) && (l.opensOnHit > l.closes || !(l.margin >= 0)))).toEqual([]);
  });
});
