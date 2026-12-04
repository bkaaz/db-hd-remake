/**
 * The candidate sounds of raw/open-assets/ measured, for a reader who cannot
 * hear them (ADR 0096, docs/open-assets.md):
 *
 *   npm run open-assets -- sounds teleport          # names containing every word
 *   npm run open-assets -- sounds --like ref.wav    # nearest to a sound first
 *   npm run open-assets -- sounds --max 0.6 --min-hz 2000 --sort glide --top 30
 *   ... --sheet                                     # their spectrograms, preview/
 *
 * Every row is followed by its link into the browser (tools/open-assets/), and
 * the list ends with one link to them all.
 *
 * Decoding is ffmpeg's (any format a pack ships); the measures are cached in
 * logs/ by path and modification time. A sound a pack ships in several
 * formats is listed once, in the first one found.
 */

import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { link } from "../tools/open-assets/src/address.ts";
import { buildCatalog } from "../tools/open-assets/src/catalog.ts";
import { distance, measureSpectra, type SoundFeatures } from "../tools/open-assets/src/soundFeatures.ts";
import { spectra } from "../tools/open-assets/src/spectrum.ts";
import { spectrogramSheet } from "../tools/open-assets/src/spectrogram.ts";
import { encodePng } from "../src/sprites/png.ts";

const ROOT = "raw/open-assets";
/** Bumped when SoundFeatures changes, so old measures are taken again. */
const CACHE = "logs/open-assets-sounds-v2.json";
const SHEET = "preview/open-assets-sounds.png";
const RATE = 22050;

type Cache = Record<string, { mtime: number; f: SoundFeatures }>;

function decode(file: string): Float32Array {
  const out = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], {
    maxBuffer: 1 << 30,
  });
  if (out.status !== 0) throw new Error(`ffmpeg failed on ${file}: ${out.stderr}`);
  const b = out.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** From the first audible sample, so the sheet's rows start together. */
function fromSound(samples: Float32Array): Float32Array {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const start = samples.findIndex((v) => Math.abs(v) >= peak * 0.05);
  return samples.subarray(Math.max(0, start - 64));
}

async function walk(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])),
  );
  return nested.flat();
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
}

async function sounds(args: string[]): Promise<void> {
  const like = flag(args, "--like");
  const max = Number(flag(args, "--max") ?? Infinity);
  const minHz = Number(flag(args, "--min-hz") ?? 0);
  const sort = flag(args, "--sort");
  const top = Number(flag(args, "--top") ?? 25);
  const sheet = args.includes("--sheet");
  const words = args.filter((a) => !a.startsWith("--")).map((w) => w.toLowerCase());

  const files = await walk(ROOT);
  const sources: Record<string, string> = {};
  for (const f of files.filter((f) => f.endsWith("/SOURCE.txt"))) sources[f] = await fs.readFile(f, "utf8");
  const packs = buildCatalog(ROOT, Object.fromEntries(files.map((f) => [f, f])), sources);

  const cache: Cache = JSON.parse(await fs.readFile(CACHE, "utf8").catch(() => "{}"));
  const rows: { key: string; file: string; f: SoundFeatures; licence: string }[] = [];
  const seen = new Set<string>();
  for (const pack of packs) {
    for (const s of pack.sounds) {
      const key = `${s.pack}/${s.path}`;
      const stem = `${s.pack}/${path.basename(s.path).replace(/\.[^.]+$/, "")}`;
      if (seen.has(stem)) continue;
      seen.add(stem);
      if (!words.every((w) => key.toLowerCase().includes(w))) continue;
      const mtime = (await fs.stat(s.url)).mtimeMs;
      if (cache[key]?.mtime !== mtime) cache[key] = { mtime, f: measureSpectra(spectra(decode(s.url), RATE)) };
      rows.push({ key, file: s.url, f: cache[key].f, licence: pack.source.licence ?? "?" });
    }
  }
  await fs.mkdir("logs", { recursive: true });
  await fs.writeFile(CACHE, JSON.stringify(cache));

  const ref = like ? measureSpectra(spectra(decode(like), RATE)) : null;
  const kept = rows.filter((r) => r.f.duration <= max && r.f.centroid >= minHz);
  const score = (r: (typeof rows)[number]) =>
    ref ? distance(r.f, ref) : sort ? -Number(r.f[sort as keyof SoundFeatures]) : 0;
  kept.sort((a, b) => score(a) - score(b));
  const shown = kept.slice(0, top);

  const fmt = (f: SoundFeatures) =>
    [f.duration.toFixed(2), f.attack.toFixed(2), f.sustain.toFixed(2), Math.round(f.centroid), f.flatness.toFixed(2), Math.round(f.pitch), f.glide.toFixed(1)]
      .map((v) => String(v).padStart(6))
      .join(" ");
  console.log(`  #   dist    dur    atk    sus     hz   flat  pitch  glide  licence  file`);
  if (ref) console.log(`  0      —  ${fmt(ref)}  (reference) ${like}`);
  shown.forEach((r, i) => {
    const d = ref ? distance(r.f, ref).toFixed(2) : "—";
    console.log(`${String(i + 1).padStart(3)} ${d.padStart(6)} ${fmt(r.f)}  ${r.licence.padEnd(8)} ${r.key}`);
    console.log(`           ${link({ asset: r.key })}`);
  });
  console.log(`${shown.length} of ${kept.length} matching (${rows.length} measured)`);
  console.log(`all of them: ${link({ keys: shown.map((r) => r.key) })}`);

  if (sheet) {
    const list = [...(like ? [like] : []), ...shown.map((r) => r.file)].map((f) => spectra(fromSound(decode(f)), RATE));
    const seconds = Math.min(4, Math.max(...[ref, ...shown.map((r) => r.f)].map((f) => (f ? f.duration : 0))) + 0.2);
    await fs.mkdir("preview", { recursive: true });
    await fs.writeFile(SHEET, encodePng(spectrogramSheet(list, 800, seconds)));
    console.log(`${SHEET}: row 1 is ${like ? "the reference" : "#1"}, ${seconds.toFixed(1)} s across, a mark every 0.25 s`);
  }
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === "sounds") await sounds(rest);
else console.log("usage: npm run open-assets -- sounds [words] [--like file] [--max s] [--min-hz hz] [--sort key] [--top n] [--sheet]");
