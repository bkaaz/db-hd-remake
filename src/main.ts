import { Application } from "pixi.js";
import { readData } from "./data/files";
import type { Sounds } from "./audio/sounds";
import { Audio } from "./audio/playback";
import { Music } from "./audio/music";
import { Toggles } from "./debug/toggles";
import { Keyboard } from "./input/keyboard";
import { Controls } from "./input/controls";
import { FrameClock } from "./frameClock";
import { startRecording, stopRecording } from "./log";
import { queryFor, type Scene, type SceneContext, type SceneRequest } from "./scene";
import { firstRequest, REMEMBERED } from "./sceneSource";
import { DebugScene } from "./scenes/debug";
import { SelectScene } from "./scenes/select";
import { showMessage, type Notice } from "./ui/notices";
import { Page } from "./ui/page";
import { SetupBar } from "./ui/setup";
import { SwitchBar } from "./ui/switches";

/**
 * Game entry point: put a renderer on the page, load what every scene needs,
 * run the first scene, and turn the crank.
 *
 * Nothing here knows what a fight is. A scene asks to be replaced by returning
 * a request, and this is the only place that turns a request into a scene —
 * which is also why the address bar can do it (ADR 0008).
 */

async function boot(): Promise<void> {
  const app = new Application();
  // Left to itself, a laptop's browser may pick the weaker GPU on battery;
  // the stronger one costs some battery.
  await app.init({ background: "#101018", antialias: false, powerPreference: "high-performance" });
  // The canvas is the game's screen and nothing else; the page sizes it (ADR 0041).
  const page = new Page(localStorage);
  page.mount(app.canvas, (width, height) => app.renderer.resize(width, height));

  const toggles = new Toggles(localStorage);
  // the recording is a file being written, not only a flag
  toggles.onChange((toggle) => {
    if (toggle === "recording") (toggles.get("recording") ? startRecording : stopRecording)();
  });
  const controls = new Controls(new Keyboard(toggles));
  const bank = (await readData<Sounds>("audio/sounds.json")) ?? {};
  const audio = new Audio(bank);
  audio.start();
  const music = new Music(audio, localStorage);
  const ctx: SceneContext = { app, page, bank, audio, music, controls };

  /** Null while a scene is being loaded: the crank turns, nothing happens. */
  let scene: Scene | null = null;
  let loading = false;
  /** Why the last scene could not be built — taken down by the next pick. */
  let failure: Notice | null = null;
  let builds = 0;

  function go(request: SceneRequest): void {
    // Remembered rather than written into the address: a reload lands where
    // you were, and the address stays short (ADR 0008).
    localStorage.setItem(REMEMBERED, queryFor(request));
    setup.show(request);
    if (scene?.take?.(request)) return;
    scene?.destroy();
    scene = null;
    failure?.destroy();
    failure = null;
    loading = true;
    // Two picks in quick succession build two scenes; only the last may run.
    const ticket = ++builds;
    void build(ctx, request).then((result) => {
      if (ticket !== builds) {
        if (typeof result !== "string") result.destroy();
        return;
      }
      loading = false;
      if (typeof result === "string") failure = showMessage(page.notices, result);
      else scene = result;
    });
  }

  const first = firstRequest(new URL(location.href), localStorage.getItem(REMEMBERED));
  if (typeof first.request === "string") {
    showMessage(page.notices, first.request);
    return;
  }
  // What the address asked for is remembered now, so it can go: an old link
  // left in the bar would undo every pick made since on the next reload.
  history.replaceState(null, "", location.pathname);
  const setup = new SetupBar(first.request, go, page, music, toggles);
  new SwitchBar(page, toggles);
  if (first.notice) setup.say(first.notice);
  go(first.request);

  const clock = new FrameClock();
  // Pixi draws on every monitor frame; the picture only changes with a game
  // frame, so at 120Hz half of that was the same picture drawn again.
  app.ticker.remove(app.render, app);
  app.ticker.add((ticker) => {
    clock.pass(ticker.deltaMS);
    let stepped = false;
    while (clock.take()) {
      stepped = true;
      if (!scene) continue;
      const next = scene.step(controls);
      if (next) {
        go(next);
        break;
      }
    }
    if (stepped) {
      scene?.render(controls);
      app.render();
    }
    if (loading) clock.forget();
  });
}

/** The only place that knows which class serves which request. */
function build(ctx: SceneContext, request: SceneRequest): Promise<Scene | string> {
  switch (request.scene) {
    case "debug":
      return DebugScene.create(ctx, request);
    case "select":
      return SelectScene.create(ctx);
  }
}

void boot();
