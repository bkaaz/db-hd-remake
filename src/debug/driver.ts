import { NO_INPUT, type Entity, type WorldInput } from "../entity/entity";
import { Ai, type AiSetup } from "../ai/brain";
import { sightOf } from "../ai/sight";
import { aiScriptNamed, type AiScriptDef } from "../ai/slots";
import type { Side } from "./control";
import { Dummy } from "./dummy";
import type { DummyScriptDef } from "./dummyScripts";

/**
 * What plays one side each frame, built from what the request says of it
 * (`debug/control.ts`): the keyboard, a dummy's timeline, or an AI. The one
 * place the three meet, so the scene asks a side for its input and nothing
 * else.
 */
export type Driver = { by: "player" } | { by: "dummy"; dummy: Dummy } | { by: "ai"; ai: Ai };

export interface Scripts {
  dummy: DummyScriptDef[];
  ai: AiScriptDef[];
}

/** Side `n`'s driver, or what is wrong with the script it names. */
export function driverOf(n: 1 | 2, side: Side, scripts: Scripts, setup: AiSetup, note: (text: string) => void): Driver | string {
  if (side.control === "player") return { by: "player" };
  if (side.control === "dummy") {
    const def = side.script === undefined ? {} : scripts.dummy.find((s) => s.name === side.script);
    if (!def) return `there is no dummy script "${side.script}"`;
    const dummy = Dummy.from(def);
    return typeof dummy === "string" ? `p${n}'s dummy: ${dummy}` : { by: "dummy", dummy };
  }
  const named = side.script === undefined ? null : aiScriptNamed(scripts.ai, side.script);
  if (typeof named === "string") return named;
  // each side its own dice from the one seed, so one number names the whole fight
  const own = { ...setup, ...named?.def.setup, seed: setup.seed + (n - 1) };
  return { by: "ai", ai: new Ai(own, (text) => note(`P${n} ${text}`), named?.script ?? null) };
}

export interface Frame {
  /** The autoplay switch: off, the dummy and the AI stand still. */
  autoplay: boolean;
  /** The keyboard's and the pad's, this frame. */
  pressed: WorldInput;
  me: Entity;
  foe: Entity | null;
  /** A hit pause holds the bodies: the dummy's clock with them. */
  frozen: boolean;
}

/**
 * The side's input this frame. With autoplay off the keyboard plays player
 * one whoever is set to, and player two stands; on, each side its own — the
 * keyboard player one's alone, there being no second player yet. The AI
 * looks every frame, even locked, so it sees an intro end as a player does.
 */
export function inputOf(n: 1 | 2, driver: Driver, f: Frame): WorldInput {
  const keyboard = n === 1 ? f.pressed : NO_INPUT;
  if (driver.by === "dummy") {
    const played = driver.dummy.input({ on: f.autoplay, facing: f.me.facing, frozen: f.frozen });
    return f.autoplay ? played : keyboard;
  }
  if (driver.by === "ai") {
    if (!f.autoplay || !f.foe) return keyboard;
    return driver.ai.input(sightOf(f.me, f.foe));
  }
  return keyboard;
}
