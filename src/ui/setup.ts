import type { DebugRequest, SceneRequest } from "../scene";
import { arenaList, colourSets, dataDirs, readData } from "../data/files";
import { field, line, picker, segmented, type Choice } from "./controls";
import type { Page } from "./page";
import { SCALES, type ScaleChoice } from "./scale";
import { cartridge } from "../cartridge/romFile";
import { fightSongIds } from "../apu/music";
import type { Music } from "../audio/music";
import { readSongPick } from "../match/song";
import { RushPicks } from "./rushPicks";
import { SettingsPanel, type Tab } from "./settings";
import { FIGHT_SWITCHES, keyTable, switchPills } from "./switches";
import { tuningLine } from "./tuning";
import { tuningTabs } from "./tuningTabs";
import type { Toggles } from "../debug/toggles";

/**
 * The picks that set a scene up, each where it belongs: over the game's
 * screen what is reached for all the time — the scene, the mode, who fights,
 * the settings' switch; in the settings panel what is set once or tuned;
 * under player one's readout his rush. A pick is a new request handed to
 * `go`, which rebuilds the scene from it as an address would (ADR 0008) —
 * this holds no state the request does not. The scale is the page's
 * (`Page.scale`), not the scene's: changing it rebuilds nothing.
 */

interface Arena {
  name: string;
  times: string[];
}

const FIRST_DEBUG: DebugRequest = { scene: "debug", p1: "goku", p2: "goku", mode: 0 };
/**
 * Health to start from; none lit is full, and picking the lit one again goes
 * back to it (owner). Above a fighter's own full it is full.
 */
const HEALTHS = [50, 80, 150, 200, 400];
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
  private modes = 1;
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
    this.panel = new SettingsPanel(page.settings, () => toggles.set("settings", false));
    // the panel and the fight's switches are drawn here; the bar's redraw themselves
    toggles.onChange((toggle) => (toggle === "settings" || FIGHT_SWITCHES.some(([t]) => t === toggle)) && this.render());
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
    const [sets, arenas, debug] = await Promise.all([colourSets(), arenaList(), readData<{ modes?: unknown[] }>("debug.json")]);
    this.fighters = dataDirs("entities");
    this.colourSets = sets;
    this.arenas = arenas;
    this.modes = debug?.modes?.length ?? 1;
    this.render();
  }

  private render(): void {
    const r = this.request;
    const top = line(field("scene", segmented(r.scene, [["select", "select"], ["debug", "debug"]], (v) => this.go(v === "debug" ? this.debug : { scene: "select" }))));
    const fight: HTMLElement[] = [];
    const tuning: Tab[] = [];
    const rush: HTMLElement[] = [];
    if (r.scene === "debug") {
      const change = (to: Partial<DebugRequest>) => this.go({ ...r, ...to });
      const modes = Array.from({ length: this.modes }, (_, i): Choice => [String(i), String(i)]);
      top.append(field("mode", segmented(String(r.mode), modes, (v) => change({ mode: Number(v) }))));
      const fighters: Choice[] = this.fighters.map((f) => [f, f]);
      // another fighter's rush is not his: player one's pick goes with him
      top.append(field("P1", picker(r.p1, fighters, (name) => this.go({ ...without(r, "rush1", "tempo1"), p1: name }))));
      top.append(field("P2", picker(r.p2, fighters, (p2) => change({ p2 }))));
      fight.push(...this.fightFields(r, change));
      tuning.push(...tuningTabs(r, this.go));
      // a rush of player one's, tried out: a new address, as every pick here is
      rush.push(
        ...this.rush.fields(r.p1, { rush: r.rush1, tempo: r.tempo1 }, ({ rush, tempo }) =>
          this.go({ ...without(r, "rush1", "tempo1"), ...(rush !== undefined && { rush1: rush }), ...(tempo !== undefined && { tempo1: tempo }) }),
        ),
      );
    }
    fight.push(field("scale", this.scalePicker()));
    const open = this.toggles.get("settings");
    const spacer = document.createElement("span");
    spacer.className = "spacer";
    top.append(spacer, ...switchPills(this.toggles, [["settings", "settings"]]));
    const notice = this.notice ? [noticeLine(this.notice)] : [];
    this.page.setup.replaceChildren(top, ...notice);
    this.page.sides[0].setup.replaceChildren(...rush);
    this.page.sides[1].setup.replaceChildren();
    const tabs: Tab[] = [{ name: "fight", controls: fight }, ...tuning, { name: "keys", controls: [keyTable()] }];
    this.panel.show(open, tabs, r.scene === "debug" ? tuningLine(r) : "standing");
  }

  /** Where it is fought, to what, and how each side starts: the panel's first tab. */
  private fightFields(r: DebugRequest, change: (to: Partial<DebugRequest>) => void): HTMLElement[] {
    const fields: HTMLElement[] = [];
    const arena = this.arenas.find((a) => a.name === r.arena);
    const arenas: Choice[] = [["", "grid"], ...this.arenas.map((a): Choice => [a.name, a.name])];
    fields.push(field("arena", picker(r.arena ?? "", arenas, (v) => this.go({ ...without(r, "arena", "time"), ...(v && { arena: v }) }))));
    if (arena) fields.push(field("time", segmented(r.time ?? arena.times[0] ?? "", arena.times.map((t): Choice => [t, t]), (time) => change({ time }))));
    // the page's pick, not the scene's: a new one is heard at once and rebuilds nothing
    const songs: Choice[] = [["none", "none"], ["random", "random"], ...this.songs.map((s): Choice => [String(s), String(s)])];
    fields.push(field("music", picker(String(this.music.pick), songs, (v) => (this.music.pick = readSongPick(v)))));
    const healths: Choice[] = HEALTHS.map((h) => [String(h), String(h)]);
    (["p1", "p2"] as const).forEach((who, i) => {
      const key = who === "p1" ? "hp1" : "hp2";
      const now = r[key] === undefined ? "" : String(r[key]);
      const pal = who === "p1" ? "pal1" : "pal2";
      fields.push(
        // auto is the original's: player two's second set when both are the same fighter
        // a set of ours shows as the next number after the cartridge's two, its name in the address
        field(`P${i + 1} palette`, segmented(r[pal] ?? "", [...COLOURS, ...(this.colourSets[r[who]] ?? []).map((c, n): Choice => [c, String(n + 3)])], (v) => this.go(v ? { ...r, [pal]: v } : without(r, pal)))),
        field(`P${i + 1} hp`, segmented(now, healths, (v) => this.go(v === now ? without(r, key) : { ...r, [key]: Number(v) }))),
      );
    });
    fields.push(field("switches", span(...switchPills(this.toggles, FIGHT_SWITCHES))));
    return fields;
  }

  private scalePicker(): HTMLElement {
    const options: Choice[] = [["auto", "auto"], ...SCALES.map((s): Choice => [String(s), `×${s}`])];
    return segmented(String(this.page.scale), options, (v) => {
      this.page.scale = v === "auto" ? "auto" : (Number(v) as ScaleChoice);
      this.render();
    });
  }
}

function span(...children: HTMLElement[]): HTMLElement {
  const element = document.createElement("span");
  element.className = "pills";
  element.append(...children);
  return element;
}

function noticeLine(text: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "notice-line";
  element.textContent = text;
  return element;
}

/** The request without some of its optional parameters. */
function without(r: DebugRequest, ...keys: ("arena" | "time" | "hp1" | "hp2" | "pal1" | "pal2" | "rush1" | "tempo1")[]): DebugRequest {
  const copy = { ...r };
  for (const k of keys) delete copy[k];
  return copy;
}
