import type { Application } from "pixi.js";
import { CONTROLS, type Control } from "./debug/control";
import { AI_KEYS, AI_MAX, type AiKey } from "./ai/address";
import type { Audio } from "./audio/playback";
import type { Music } from "./audio/music";
import type { Sounds } from "./audio/sounds";
import type { Controls } from "./input/controls";
import type { Page } from "./ui/page";

/**
 * A scene is one screen of the game, and the only thing `main.ts` knows how to
 * run. The debug scene is one; a character select and a title are others, and
 * the fight a player will actually play is still ahead of us.
 *
 * **Every scene is built from a small serialisable request** — never from
 * objects the previous scene happened to leave behind (ADR 0008). That is what
 * makes jumping straight to the screen you are
 * working on free rather than a feature: if a character select can describe a
 * match in three values, so can the address bar.
 *
 * A scene asks to be replaced by *returning a request*, not by building its
 * successor. Otherwise the character select would have to know how to construct
 * a match — its modules, its loading, its wiring — and the two screens would be
 * welded together. Returning a request means the select and the URL speak the
 * same language, and only `main.ts` turns that language into a scene.
 */
export interface Scene {
  /** One fixed step. Returns a request to change scene, or null to carry on. */
  step(controls: Controls): SceneRequest | null;
  /** Draw, once per rendered frame rather than per game frame. */
  render(controls: Controls): void;
  /**
   * Give everything back: display objects and, above all, listeners. A scene
   * that outlives its own resize handler moves fighters that no longer exist.
   */
  destroy(): void;
  /**
   * Run `request` in place when it differs only by what can change while the
   * fight goes on; false, and it is built again. A pick that only tries
   * something on the running fight need not start it over.
   */
  take?(request: SceneRequest): boolean;
}

/** What to run, in the few values it takes to say it. */
export type SceneRequest = { scene: "select" } | DebugRequest;

export interface DebugRequest {
  scene: "debug";
  p1: string;
  p2: string;
  /**
   * Who plays each side, the script it plays by name, where it starts
   * (`debug/control.ts`): none, player one the keyboard and player two the
   * AI choosing for itself, where the fight puts them.
   */
  c1?: Control;
  c2?: Control;
  s1?: string;
  s2?: string;
  at1?: number;
  at2?: number;
  /** An arena from `data/arenas/`; none means the debug grid. */
  arena?: string;
  /** One of that arena's lightings; none means its first. */
  time?: string;
  /**
   * Player one's health to start from, out of the full amount — which stays
   * what charging refills to, as the original's starting health does.
   */
  hp1?: number;
  /** Player two's, the same way. */
  hp2?: number;
  /** Ki player one starts with; none is the fight's own start (`START_KI`), above his meter is full. */
  ki1?: number;
  /** Player two's, the same way. */
  ki2?: number;
  /**
   * Player one's colours: "1" his own palette, "2" his second (the next
   * record), or one of his colour sets of ours by name (`palettes.json`).
   * None is the original's rule: player two's second when both sides are
   * the same fighter ($01:82F2).
   */
  pal1?: string;
  /** Player two's, the same way. */
  pal2?: string;
  /**
   * Player one's rush tried out, each slot's blow and maybe its effect —
   * `A1=m90,A2=m92,S1=m93:knockback` (`combat/rushAddress.ts`): the debug
   * panel's, laid on his own states.
   */
  rush1?: string;
  /** How fast player one's rush plays, 1 its own (`combat/rushTempo.ts`): the panel's tempo. */
  tempo1?: number;
  /** Every blow's hitstop against what its type says, 1 as it is (`Entity.hitstopScale`). */
  hitstop?: number;
  /** Ki each fighter gains a second by himself (`Entity.kiRegen`), the code's unless asked: the balance tab's. */
  kiregen?: number;
  /** Ki a whole rush that lands pays its attacker (`Entity.kiPerRush`), the code's unless asked: the balance tab's. */
  kirush?: number;
  /**
   * The counter's numbers (`CounterTuning`), the code's unless asked — the
   * balance tab's: guard with towards's window, guard alone's, reeling's, and
   * the first counter's pause, in frames; its fatigue from neutral and
   * reeling.
   */
  cwin?: number;
  ctimed?: number;
  creact?: number;
  cpause?: number;
  /** The game's speed through a counter after its pause, 1 in this many frames: the balance tab's. */
  cslow?: number;
  ftire?: number;
  ftirereact?: number;
  /** Fatigue's numbers (`FatigueTuning`), the code's unless asked — the balance tab's: a hit's, a block's, what wears off a second, and the quiet before it, in seconds. */
  fhit?: number;
  fblock?: number;
  fdrain?: number;
  fquiet?: number;
  /** The combo's scaling (`ScalingTuning`), in per cent, the code's unless asked — the balance tab's: its step, its floor, a paid blow's floor, the hitstun's. */
  sstep?: number;
  sfloor?: number;
  spaid?: number;
  sstun?: number;
  /** The share of a special's start-up out of a combo that holds him, per cent (`FLASH_HOLD`) — the balance tab's. */
  sflash?: number;
  /**
   * The AI's setup (`ai/address.ts`), the standing one unless asked — the AI
   * tab's: its seed (one seed against the same hands, the same fight), its
   * reaction in frames, and its weights, 0 to 100.
   */
  aiseed?: number;
  aireact?: number;
  aiatk?: number;
  aidef?: number;
  aictr?: number;
  aichase?: number;
  aisp?: number;
  aicombo?: number;
}

/** The counter's, the fatigue's and the scaling's numbers in the address, as `DebugRequest` names them: the balance tab's. */
export const BALANCE_KEYS = ["cwin", "ctimed", "creact", "cpause", "cslow", "ftire", "ftirereact", "fhit", "fblock", "fdrain", "fquiet", "sstep", "sfloor", "spaid", "sstun", "sflash"] as const;

/** Whether a colours pick names a set of ours rather than "1" or "2". */
export const isColourSet = (pal: string | undefined): pal is string => pal !== undefined && pal !== "1" && pal !== "2";

/**
 * What every scene is handed: the renderer, the page around it, the game-wide
 * sound bank and the player that plays it — one for the page, so its samples
 * are loaded once (`audio/playback.ts`) — and the controls — which are here rather than only in `step` because a scene may want
 * to *set* a toggle while it is being built, not just read one every frame.
 */
export interface SceneContext {
  app: Application;
  /** Where our tools go around the game's screen: readouts, notices. */
  page: Page;
  bank: Sounds;
  audio: Audio;
  music: Music;
  controls: Controls;
}

const DEFAULT_FIGHTER = "goku";

/**
 * Read a request out of the address bar.
 *
 * An unknown scene or a missing parameter is a **loud error**, never a quiet
 * fallback to the default: everything here is a string, so `p1=gokú` is the
 * realistic mistake, and silently running something else sends you debugging
 * the wrong screen.
 */
/**
 * The same request written back as a query string, so a reload lands on the
 * scene you were on rather than at the beginning.
 *
 * Deliberately the inverse of `requestFromUrl`, in the same file: two halves of
 * one vocabulary drift apart the moment they live apart.
 */
export function queryFor(request: SceneRequest): string {
  const q = new URLSearchParams({ scene: request.scene });
  if (request.scene === "debug") {
    q.set("p1", request.p1);
    q.set("p2", request.p2);
    for (const key of ["c1", "c2", "s1", "s2", "at1", "at2"] as const) if (request[key] !== undefined) q.set(key, String(request[key]));
    if (request.arena) q.set("arena", request.arena);
    if (request.time) q.set("time", request.time);
    if (request.hp1 !== undefined) q.set("hp1", String(request.hp1));
    if (request.hp2 !== undefined) q.set("hp2", String(request.hp2));
    if (request.ki1 !== undefined) q.set("ki1", String(request.ki1));
    if (request.ki2 !== undefined) q.set("ki2", String(request.ki2));
    if (request.pal1 !== undefined) q.set("pal1", request.pal1);
    if (request.pal2 !== undefined) q.set("pal2", request.pal2);
    if (request.rush1 !== undefined) q.set("rush1", request.rush1);
    if (request.tempo1 !== undefined) q.set("tempo1", String(request.tempo1));
    if (request.hitstop !== undefined) q.set("hitstop", String(request.hitstop));
    if (request.kiregen !== undefined) q.set("kiregen", String(request.kiregen));
    if (request.kirush !== undefined) q.set("kirush", String(request.kirush));
    for (const key of BALANCE_KEYS) if (request[key] !== undefined) q.set(key, String(request[key]));
    for (const key of Object.keys(AI_KEYS) as AiKey[]) if (request[key] !== undefined) q.set(key, String(request[key]));
  }
  return `?${q.toString()}`;
}

/** Whether two requests ask for the same scene but for `keys` — what a scene may change in place (`Scene.take`). */
export function sameBut(a: DebugRequest, b: DebugRequest, ...keys: (keyof DebugRequest)[]): boolean {
  const rest = (r: DebugRequest) => queryFor({ ...r, ...Object.fromEntries(keys.map((k) => [k, undefined])) });
  return rest(a) === rest(b);
}

export function requestFromUrl(url: URL): SceneRequest | string {
  const q = url.searchParams;
  const scene = q.get("scene") ?? "select";

  if (scene === "select") return { scene: "select" };
  if (scene === "debug") {
    const p1 = q.get("p1") ?? DEFAULT_FIGHTER;
    const sides: Partial<Pick<DebugRequest, "c1" | "c2" | "s1" | "s2" | "at1" | "at2">> = {};
    for (const key of ["c1", "c2"] as const) {
      const c = q.get(key);
      if (c === null) continue;
      if (!CONTROLS.includes(c as Control)) return `${key} "${c}" is not who plays — ${CONTROLS.join(", ")}`;
      sides[key] = c as Control;
    }
    for (const key of ["s1", "s2"] as const) {
      const name = q.get(key);
      if (name !== null) sides[key] = name;
    }
    for (const key of ["at1", "at2"] as const) {
      const at = q.get(key);
      if (at === null) continue;
      if (!(Number(at) >= 0 && Number(at) <= 1)) return `${key} "${at}" is not a place, 0 the left wall to 1 the right`;
      sides[key] = Number(at);
    }
    const arena = q.get("arena");
    const time = q.get("time");
    if (time !== null && arena === null) return `time "${time}" needs an arena`;
    const health: Partial<Record<"hp1" | "hp2" | "ki1" | "ki2", number>> = {};
    for (const key of ["hp1", "hp2"] as const) {
      const hp = q.get(key);
      if (hp === null) continue;
      if (!(Number.isInteger(Number(hp)) && Number(hp) >= 1)) return `${key} "${hp}" is not a whole number of health, 1 or more`;
      health[key] = Number(hp);
    }
    for (const key of ["ki1", "ki2"] as const) {
      const ki = q.get(key);
      if (ki === null) continue;
      if (!(Number.isInteger(Number(ki)) && Number(ki) >= 0)) return `${key} "${ki}" is not a whole number of ki, 0 or more`;
      health[key] = Number(ki);
    }
    const colours: Partial<Record<"pal1" | "pal2", string>> = {};
    for (const key of ["pal1", "pal2"] as const) {
      const pal = q.get(key);
      if (pal === null) continue;
      if (!/^([12]|[a-z][a-z0-9_]*)$/.test(pal)) return `${key} "${pal}" is not a set of colours — 1, 2 or a set's name`;
      colours[key] = pal;
    }
    const rush1 = q.get("rush1");
    const tempo = q.get("tempo1");
    if (tempo !== null && !(Number(tempo) >= 0.5 && Number(tempo) <= 2)) return `tempo1 "${tempo}" is not a tempo, 0.5 to 2`;
    const stop = q.get("hitstop");
    if (stop !== null && !(Number(stop) >= 0 && Number(stop) <= 2)) return `hitstop "${stop}" is not a share of the hitstop, 0 to 2`;
    const regen = q.get("kiregen");
    if (regen !== null && !(Number(regen) >= 0 && Number(regen) <= 600)) return `kiregen "${regen}" is not ki a second, 0 to 600`;
    const kirush = q.get("kirush");
    if (kirush !== null && !(Number.isInteger(Number(kirush)) && Number(kirush) >= 0 && Number(kirush) <= 60)) return `kirush "${kirush}" is not a whole number of ki, 0 to 60`;
    const counter: Partial<Record<(typeof BALANCE_KEYS)[number], number>> = {};
    for (const key of BALANCE_KEYS) {
      const n = q.get(key);
      if (n === null) continue;
      if (!(Number.isInteger(Number(n)) && Number(n) >= 0 && Number(n) <= 100)) return `${key} "${n}" is not a whole number, 0 to 100`;
      counter[key] = Number(n);
    }
    const ai: Partial<Record<AiKey, number>> = {};
    for (const key of Object.keys(AI_KEYS) as AiKey[]) {
      const n = q.get(key);
      if (n === null) continue;
      if (!(Number.isInteger(Number(n)) && Number(n) >= 0 && Number(n) <= AI_MAX[key])) return `${key} "${n}" is not a whole number, 0 to ${AI_MAX[key]}`;
      ai[key] = Number(n);
    }
    if (rush1 !== null && !/^[AS][1-4]c?=[a-z0-9_]+(:[a-z]+)?(,[AS][1-4]c?=[a-z0-9_]+(:[a-z]+)?)*$/.test(rush1)) return `rush1 "${rush1}" is not slots and their blows, as A1=m90,S1=m93:knockback`;
    return {
      scene: "debug",
      p1,
      p2: q.get("p2") ?? p1,
      ...sides,
      ...(arena !== null && { arena }),
      ...(time !== null && { time }),
      ...health,
      ...colours,
      ...(rush1 !== null && { rush1 }),
      ...(tempo !== null && { tempo1: Number(tempo) }),
      ...(stop !== null && { hitstop: Number(stop) }),
      ...(regen !== null && { kiregen: Number(regen) }),
      ...(kirush !== null && { kirush: Number(kirush) }),
      ...counter,
      ...ai,
    };
  }
  return `unknown scene "${scene}" — try select or debug`;
}
