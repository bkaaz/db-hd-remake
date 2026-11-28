import type { DebugRequest, SceneRequest } from "../scene";
import { loadAiScripts } from "../ai/slots";
import { CONTROLS, sideOf, withSide, type Control } from "../debug/control";
import { loadDummyScripts } from "../debug/dummyScripts";
import { arenaList, colourSets, dataDirs } from "../data/files";
import { field, line, picker, segmented, type Choice } from "./controls";
import type { Page } from "./page";
import { SCALES, type ScaleChoice } from "./scale";
import { cartridge } from "../cartridge/romFile";
import { fightSongIds } from "../apu/music";
import type { Music } from "../audio/music";
import { readSongPick } from "../match/song";
import { RushPicks } from "./rushPicks";
import { SettingsPanel, type Tab } from "./settings";
import { keyTable } from "./switches";
import { balanceTab } from "./balanceTab";
import { aiTab } from "./aiTab";
import type { Toggles } from "../debug/toggles";
import { START_KI } from "../entity/entity";

/**
 * The picks that set a scene up, each where it belongs: over the game's
 * screen the scene and the scale; in the settings panel the fight
 * (where, who, how each starts, who plays him), the rules' numbers tuned, the AI, and the keys; under
 * player one's readout his rush. A pick is a new request handed to
 * `go`, which rebuilds the scene from it as an address would (ADR 0008) —
 * this holds no state the request does not. The scale is the page's
 * (`Page.scale`), not the scene's: changing it rebuilds nothing.
 */

interface Arena {
  name: string;
  times: string[];
}

const FIRST_DEBUG: DebugRequest = { scene: "debug", p1: "goku", p2: "goku" };
/**
 * Health to start from; none lit is full, and picking the lit one again goes
 * back to it (owner). Above a fighter's own full it is full.
 */
const HEALTHS = [50, 80, 150, 200, 400];
/** Ki to start from, a bar at a time; lit is what he starts with, the fight's own unless asked. */
const KIS = [0, 10, 20, 30, 40, 50, 60];
/** A fighter's palette: the original's rule, his own, or his second set; then his sets of ours. */
const COLOURS: Choice[] = [["", "auto"], ["1", "1"], ["2", "2"]];

export class SetupBar {
  private request: SceneRequest;
  /** What the debug scene was last, for switching back to it. */
  private debug: DebugRequest = FIRST_DEBUG;
  private notice = "";
  private fighters: string[] = [];
  /** Each fighter's colour sets of our own (`palettes.json`), offered beside 1 and 2. */
  private colourSets: Record<string, string[]> = {};
  private arenas: Arena[] = [];
  /** The scripts a side may play, by name (`debug/control.ts`). */
  private scripts: Record<"dummy" | "ai", string[]> = { dummy: [], ai: [] };
  /** The songs a fight plays, as the original's pre-fight choice offers them. */
  private songs: number[] = [];
  private readonly rush = new RushPicks(() => this.render());
  private readonly panel: SettingsPanel;

  constructor(
    request: SceneRequest,
    private readonly go: (request: SceneRequest) => void,
    private readonly page: Page,
    private readonly music: Music,
    private readonly toggles: Toggles,
  ) {
    this.request = request;
    this.panel = new SettingsPanel(page.settings);
    // the panel is drawn here; the bar's switches redraw themselves
    toggles.onChange((toggle) => toggle === "settings" && this.render());
    this.show(request);
    void this.load();
  }

  /** The scene now running, as the bar shows it. */
  show(request: SceneRequest): void {
    this.request = request;
    if (request.scene === "debug") this.debug = request;
    this.render();
  }

  /** A line under the controls: what the bar could not use. */
  say(notice: string): void {
    this.notice = notice;
    this.render();
  }

  private async load(): Promise<void> {
    // the songs on their own: a player still picking his ROM keeps the rest of the bar
    void cartridge().then((rom) => {
      this.songs = fightSongIds(rom);
      this.render();
    });
    const [sets, arenas, dummy, ai] = await Promise.all([colourSets(), arenaList(), loadDummyScripts(), loadAiScripts()]);
    this.scripts = { dummy: dummy.map((d) => d.name), ai: ai.map((a) => a.name) };
    this.fighters = dataDirs("entities");
    this.colourSets = sets;
    this.arenas = arenas;
    this.render();
  }

  private render(): void {
    const r = this.request;
    const top = line(field("scene", segmented(r.scene, [["select", "select"], ["debug", "debug"]], (v) => this.go(v === "debug" ? this.debug : { scene: "select" }))));
    const fight: HTMLElement[] = [];
    const balance: Tab[] = [];
    const rush: HTMLElement[] = [];
    if (r.scene === "debug") {
      const change = (to: Partial<DebugRequest>) => this.go({ ...r, ...to });
      fight.push(...this.fightFields(r, change));
      balance.push(balanceTab(r, this.go), aiTab(r, this.go));
      // a rush of player one's, tried out: a new address, as every pick here is
      rush.push(
        ...this.rush.fields(r.p1, { rush: r.rush1, tempo: r.tempo1 }, ({ rush, tempo }) =>
          this.go({ ...without(r, "rush1", "tempo1"), ...(rush !== undefined && { rush1: rush }), ...(tempo !== undefined && { tempo1: tempo }) }),
        ),
      );
    }
    top.append(field("scale", this.scalePicker()));
    this.page.setup.replaceChildren(top, ...(this.notice ? [noticeLine(this.notice)] : []));
    this.page.rush.replaceChildren(...rush);
    const tabs: Tab[] = [...(fight.length ? [{ name: "fight", controls: fight }] : []), ...balance, { name: "keys", controls: [keyTable()] }];
    this.panel.show(this.toggles.get("settings"), tabs);
  }

  /** Where it is fought and to what, then each side — who, his colours, what he starts with: the panel's first tab. */
  private fightFields(r: DebugRequest, change: (to: Partial<DebugRequest>) => void): HTMLElement[] {
    const fields: HTMLElement[] = [];
    const arena = this.arenas.find((a) => a.name === r.arena);
    const arenas: Choice[] = [["", "grid"], ...this.arenas.map((a): Choice => [a.name, a.name])];
    fields.push(field("arena", picker(r.arena ?? "", arenas, (v) => this.go({ ...without(r, "arena", "time"), ...(v && { arena: v }) }))));
    if (arena) fields.push(field("time", segmented(r.time ?? arena.times[0] ?? "", arena.times.map((t): Choice => [t, t]), (time) => change({ time }))));
    // the page's pick, not the scene's: a new one is heard at once and rebuilds nothing
    const songs: Choice[] = [["none", "none"], ["random", "random"], ...this.songs.map((s): Choice => [String(s), String(s)])];
    fields.push(field("music", picker(String(this.music.pick), songs, (v) => (this.music.pick = readSongPick(v)))));
    const fighters: Choice[] = this.fighters.map((f) => [f, f]);
    const healths: Choice[] = HEALTHS.map((h) => [String(h), String(h)]);
    const kis: Choice[] = KIS.map((k) => [String(k), String(k)]);
    (["p1", "p2"] as const).forEach((who, i) => {
      const hp = who === "p1" ? "hp1" : "hp2";
      const ki = who === "p1" ? "ki1" : "ki2";
      const pal = who === "p1" ? "pal1" : "pal2";
      const health = r[hp] === undefined ? "" : String(r[hp]);
      const start = String(r[ki] ?? START_KI);
      fields.push(
        group(`P${i + 1}`, [
          // another fighter's rush is not his: player one's pick goes with him
          field("fighter", picker(r[who], fighters, (name) => (who === "p1" ? this.go({ ...without(r, "rush1", "tempo1"), p1: name }) : change({ p2: name })))),
          // auto is the original's: player two's second set when both are the same fighter
          // a set of ours shows as the next number after the cartridge's two, its name in the address
          field("palette", segmented(r[pal] ?? "", [...COLOURS, ...(this.colourSets[r[who]] ?? []).map((c, n): Choice => [c, String(n + 3)])], (v) => this.go(v ? { ...r, [pal]: v } : without(r, pal)))),
          field("hp", segmented(health, healths, (v) => this.go(v === health ? without(r, hp) : { ...r, [hp]: Number(v) }))),
          field("ki", segmented(start, kis, (v) => this.go(Number(v) === START_KI ? without(r, ki) : { ...r, [ki]: Number(v) }))),
          ...this.controlFields(r, (i + 1) as 1 | 2),
        ]),
      );
    });
    return fields;
  }

  /** Who plays side `n` and, for the dummy or the AI, the script: none, the dummy's standing rotation or the AI's own choosing. */
  private controlFields(r: DebugRequest, n: 1 | 2): HTMLElement[] {
    const side = sideOf(r, n);
    const control = field("control", segmented(side.control, CONTROLS.map((c): Choice => [c, c]), (c) => this.go(withSide(r, n, c as Control))));
    if (side.control === "player") return [control];
    const none = side.control === "ai" ? "auto" : "rotation";
    const names: Choice[] = [["", none], ...this.scripts[side.control].map((name): Choice => [name, name])];
    return [control, field("script", picker(side.script ?? "", names, (v) => this.go(withSide(r, n, side.control, v || undefined))))];
  }

  private scalePicker(): HTMLElement {
    const options: Choice[] = [["auto", "auto"], ...SCALES.map((s): Choice => [String(s), `×${s}`])];
    return segmented(String(this.page.scale), options, (v) => {
      this.page.scale = v === "auto" ? "auto" : (Number(v) as ScaleChoice);
      this.render();
    });
  }
}

/** One player's fields, framed under his name. */
function group(title: string, fields: HTMLElement[]): HTMLElement {
  const element = document.createElement("fieldset");
  element.className = "group";
  const legend = document.createElement("legend");
  legend.textContent = title;
  element.append(legend, ...fields);
  return element;
}

function noticeLine(text: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "notice-line";
  element.textContent = text;
  return element;
}

/** The request without some of its optional parameters. */
function without(r: DebugRequest, ...keys: ("arena" | "time" | "hp1" | "hp2" | "ki1" | "ki2" | "pal1" | "pal2" | "rush1" | "tempo1")[]): DebugRequest {
  const copy = { ...r };
  for (const k of keys) delete copy[k];
  return copy;
}
