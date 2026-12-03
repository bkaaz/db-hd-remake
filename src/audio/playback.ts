/**
 * Playing sounds. The browser half of `src/audio/sounds.ts`, which owns the shapes.
 *
 * Plain Web Audio, no dependency: what a fighter needs is "play this rendered
 * sample now, several at once, with a little wobble", and that is a few dozen
 * lines.
 *
 * Browsers refuse to start audio until the user has interacted with the page.
 * The game calls `start`: the context is made at once, suspended, so every
 * sample is decoded before the first press, which wakes it. Without `start`
 * (the editor) the context is made on the first sound, which then waits.
 */

import { withVoices } from "./bank";
import { rateFor, sampleKey, soundForLine, soundForRom, type Sounds } from "./sounds";
import { cartridge } from "../cartridge/romFile";
import SamplesWorker from "./samples.worker.ts?worker";
import type { SampleReply, SampleRequest } from "./samples.worker";

/** What a fighter, or anything it throws, plays its sounds through. */
export interface SoundPlayer {
  play(id: string | undefined): void;
  playRom(id: number): void;
  playLine(id: number): void;
}

/**
 * A sound asked for again while it still plays starts again: the earlier
 * copy stops. The original's sound driver restarts a sound's voices so
 * (`tools/re/log-dsp.lua`, `rom.md`, The sounds) — per side, since player
 * two's sounds are other ids in the original and never cut player one's.
 */
export class Audio implements SoundPlayer {
  private ctx: AudioContext | null = null;
  /** Rendered samples by `sampleKey`, empty until the context exists. */
  private readonly samples = new Map<string, AudioBuffer>();
  /** Every sample a map played from names, and those already asked for. */
  private readonly wanted = new Set<string>();
  private readonly requested = new Set<string>();
  /** The copy of each sound still playing, by side and id, for the next to stop. */
  private readonly playing = new Map<string, AudioScheduledSourceNode>();
  /** Where the samples are rendered, made with the first; it is given the cartridge once. */
  private worker: Promise<Worker> | null = null;

  constructor(private readonly sounds: Sounds) {
    this.want(sounds);
  }

  /**
   * Make the context now and load every sample into it; the first key or
   * click on `page` wakes it. One `Audio` for the page's life: made per scene,
   * each would load everything again and its first voice would be silent.
   */
  start(page: Window = window): void {
    const ctx = this.context();
    if (!ctx) return;
    const wake = () => {
      if (ctx.state === "suspended") void ctx.resume();
    };
    page.addEventListener("keydown", wake);
    page.addEventListener("pointerdown", wake);
  }

  /**
   * One side of the fight: these sounds plus that fighter's own voice, and
   * restarting only its own copies. A voice is a fighter's — two fighters'
   * lines share the cartridge's ids — so each side looks them up in its own map.
   */
  side(name: string, voices?: Sounds): SoundPlayer {
    const sounds = withVoices(this.sounds, voices);
    this.want(sounds);
    return {
      play: (id) => this.play(id, name, sounds),
      playRom: (id) => this.play(soundForRom(sounds, id), name, sounds),
      playLine: (id) => this.play(soundForLine(sounds, id), name, sounds),
    };
  }

  /** Say the spoken line matched to a cartridge id; an unmatched one is silent. */
  playLine(id: number): void {
    this.play(soundForLine(this.sounds, id));
  }

  /** Play the sound matched to a cartridge id; an unmatched id is silent. */
  playRom(id: number): void {
    this.play(soundForRom(this.sounds, id));
  }

  /** Play a sound by id, for `side`. Unknown ids are silent, deliberately — see below. */
  play(id: string | undefined, side = "", sounds = this.sounds): void {
    if (!id) return;
    const spec = sounds[id];
    // A missing sound is not worth a crash or a warning per frame: sound is the
    // last thing added to a move and the first thing forgotten.
    if (!spec) return;
    const ctx = this.context();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();

    // Silent until the driver has rendered it: nothing stands in.
    const key = sampleKey(spec);
    const sample = key ? this.samples.get(key) : undefined;
    if (!sample) return;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(spec.gain, ctx.currentTime);
    gain.connect(ctx.destination);
    const src = ctx.createBufferSource();
    src.buffer = sample;
    src.playbackRate.setValueAtTime(rateFor(spec, Math.random()), ctx.currentTime);
    this.restart(`${side}:${id}`, src);
    src.connect(gain);
    src.start();
  }


  /** Stop the copy of this sound still playing, and remember the new one. */
  private restart(key: string, node: AudioScheduledSourceNode): void {
    const before = this.playing.get(key);
    if (before) {
      try {
        before.stop();
      } catch {
        // already stopped, or never started
      }
    }
    this.playing.set(key, node);
    node.addEventListener("ended", () => {
      if (this.playing.get(key) === node) this.playing.delete(key);
    });
  }

  /**
   * Whether a sound asked for now is heard: a browser keeps the context
   * asleep until the page is first clicked or typed in. With no context at
   * all nothing is ever heard, so nothing is worth waiting for.
   */
  get awake(): boolean {
    const ctx = this.context();
    return !ctx || ctx.state === "running";
  }

  /** The page's one audio context, made on first use; null where there is none. */
  context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      this.ctx = new AudioContext();
    } catch {
      this.ctx = null;
    }
    if (this.ctx) void this.loadSamples(this.ctx);
    return this.ctx;
  }

  /** Note the samples `sounds` plays, and render the new ones if there is a context. */
  private want(sounds: Sounds): void {
    for (const spec of Object.values(sounds)) {
      const key = sampleKey(spec);
      if (key) this.wanted.add(key);
    }
    if (this.ctx) void this.loadSamples(this.ctx);
  }

  /** Render every wanted sample not yet asked for, each once. */
  private async loadSamples(ctx: AudioContext): Promise<void> {
    const keys = [...this.wanted].filter((f) => !this.requested.has(f));
    if (keys.length === 0) return;
    for (const f of keys) this.requested.add(f);
    await this.render(ctx, keys);

    // One line a load, because "I cannot hear it" needs to be answerable
    // without a debugger: a sound whose sample is missing is silent, and that
    // is indistinguishable from never firing.
    console.info(`[sounds] ${this.samples.size}/${this.requested.size} sample(s) loaded`);
  }

  /** The cartridge's driver playing each effect, voice and line, on the worker: settled once all are in. */
  private async render(ctx: AudioContext, keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const worker = await this.startWorker();
    await new Promise<void>((resolve) => {
      let left = keys.length;
      const take = (e: MessageEvent<SampleReply>) => {
        if (!keys.includes(e.data.key)) return;
        const { key, rate, left: l, right: r } = e.data;
        const buffer = ctx.createBuffer(2, Math.max(1, l.length), rate);
        buffer.copyToChannel(l, 0);
        buffer.copyToChannel(r, 1);
        this.samples.set(key, buffer);
        if (--left > 0) return;
        worker.removeEventListener("message", take);
        resolve();
      };
      worker.addEventListener("message", take);
      for (const key of keys) worker.postMessage({ key } satisfies SampleRequest);
    });
  }

  private startWorker(): Promise<Worker> {
    this.worker ??= cartridge().then((rom) => {
      const worker = new SamplesWorker();
      worker.addEventListener("error", (e) => console.error(`[sounds] the samples' worker failed: ${e.message}`));
      worker.postMessage({ rom } satisfies SampleRequest);
      return worker;
    });
    return this.worker;
  }
}
