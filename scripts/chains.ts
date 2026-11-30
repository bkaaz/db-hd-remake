import { readFileSync } from "node:fs";
import path from "node:path";
import {
  animationsWithNoState,
  chainLinks,
  openings,
  stoppedAdvantage,
  unassigned,
  type AnimSteps,
} from "../src/combat/chains";
import { HIT_TYPES, withHitTypes } from "../src/combat/hitTypes";
import { rushReach, thrownPast, type ReachAnim } from "../src/combat/rushReach";
import { RUSH } from "../src/combat/rushSlots";
import type { StatesFile } from "../src/entity/states";

/**
 * `npm run chains -- <entity>` — what cancels into what, and by how much.
 *
 * The picture the test cannot give: `npm test` says a link works or does not,
 * this says how many frames of room it has. That is the number you tune against,
 * and without it the loop is "guess, play, record, guess again".
 *
 * Prints; writes nothing. A committed table of links would be stale the first
 * time a number moved — see `docs/plan.md`.
 */

const name = process.argv[2] ?? "goku";
const dir = path.join("data", "entities", name);
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T;

const states = withHitTypes(read<StatesFile>("states.json"));
const anims = read<Record<string, AnimSteps>>("animations.json");
const { hitstun } = read<{ hitstun: number }>("attributes.json");

const links = chainLinks(states, anims, hitstun);
if (links.length === 0) {
  console.log(`${name}: no chains — no transition asks for "cancelable"`);
  process.exit(0);
}

const pad = (s: string | number, n: number): string => String(s).padEnd(n);
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
/** The two-letter code of a state's hit type, the way blows are written down. */
const code = (state: string): string => HIT_TYPES[states.states[state]?.type ?? ""]?.code ?? "—";
console.log(`${name} — ${links.length} cancels\n`);

// A cancel graph starts from nowhere without these: what opens each string.
for (const o of openings(states)) {
  console.log(`${pad(o.when, 34)}→ ${pad(o.to, 16)}${pad(code(o.to), 4)}${o.from.join(", ")}`);
}
console.log();
console.log(
  pad("from", 16) + pad("type", 6) + pad("on", 9) + pad("→ into", 18) + pad("type", 6) + pad("hit/miss–by", 13) + pad("window", 8) + pad("start-up", 10) + pad("latest hit", 12) + pad("hitstun", 9) + pad("depth", 7) + pad("margin", 8) + "if stopped",
);

for (const l of links.sort((a, b) => a.depth - b.depth || a.from.localeCompare(b.from))) {
  const verdict =
    l.opensOnHit > l.closes
      ? "  ✗ NEVER OPENS"
      : l.launcher
        ? "  (launcher — chain ends here)"
        : l.margin < 0
          ? "  ✗ DROPS"
          : l.opens > l.closes
            ? "  (a miss goes on at its frame only)"
            : "";
  console.log(
    pad(l.from, 16) +
      pad(code(l.from), 6) +
      pad(l.on ?? "—", 9) +
      pad(`→ ${l.to}`, 18) +
      pad(code(l.to), 6) +
      pad(`${l.opensOnHit}/${l.opens}–${l.closes}`, 13) +
      pad(l.window, 8) +
      pad(l.startup, 10) +
      pad(`+${l.worst}`, 12) +
      pad(l.hitstun, 9) +
      pad(l.depth, 7) +
      pad(`${l.margin >= 0 ? "+" : ""}${l.margin}`, 8) +
      signed(stoppedAdvantage(states.states[l.from], anims[states.states[l.from].anim], hitstun)) +
      verdict,
  );
}

// the rush's reach against himself, A1 landed at its tip (combat/rushReach.ts)
// A1, then each slot a cancel of the one before leads to
const line: string[] = states.states[RUSH[0]] ? [RUSH[0]] : [];
for (const r of RUSH.slice(1)) if (links.some((l) => l.from === line[line.length - 1] && l.to === r)) line.push(r);
const sides = { states, anims: anims as unknown as Record<string, ReachAnim> };
const reach = rushReach(sides, sides, line, hitstun);
if (reach.length > 0) {
  const { gravity } = read<{ gravity: number }>("attributes.json");
  console.log("\nreach, A1 landed at its tip, against himself:");
  for (const r of reach) console.log(`  ${pad(`${r.from} → ${r.to}`, 22)}${pad(`${r.distance} px apart`, 14)}${signed(r.margin)} px${r.margin < 0 ? "  ✗ SHORT" : ""}`);
  const past = thrownPast(sides, sides, line, hitstun, gravity);
  if (past !== null) console.log(`  ${pad(`${line[line.length - 1]} throws him`, 36)}${signed(past)} px past A1's reach${past <= 0 ? "  ✗ IN REACH" : ""}`);
}

const waiting = unassigned(states);
if (waiting.length > 0) {
  console.log(`\nunassigned — attacks defined, and no transition leads to them:\n  ${waiting.join(", ")}`);
}
const parked = animationsWithNoState(states, anims);
if (parked.length > 0) {
  console.log(`\nno state — animations nothing plays:\n  ${parked.join(", ")}`);
}

console.log(
  "\nlatest hit = window + start-up: the most frames that can pass between this blow\n" +
    "and the next one, since the player decides when to press. It has to fit inside\n" +
    "the hitstun this blow still gives at its depth in the chain.\n" +
    "hit/miss–by: of this blow's state, the frames the cancel may fire on — from the\n" +
    "first it can land, if it connected (taken after the hit pause), or from the one\n" +
    "its last hit box is gone, if it missed; to its cancelBy.\n" +
    "if stopped: frames he is still reeling once the attacker is free, should the\n" +
    "string stop on this blow landed late — above 0, a blow can begin again.",
);
