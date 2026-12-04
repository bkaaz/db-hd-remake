/**
 * What a sound is like, in numbers a search can filter on — for a reader who
 * cannot hear it. Measured over its audible part only: the silence a file
 * opens or ends with says nothing about the sound.
 *
 * `glide` and `pitch` follow the loudest frequency of the windows that have
 * one (a noise has none); `flatness` tells the two apart.
 */

import { binHz, HOP, spectra, type Spectra } from "./spectrum";

export interface SoundFeatures {
  /** Seconds, audible part only. */
  duration: number;
  /** Seconds from the first audible window to the loudest. */
  attack: number;
  /** Mean loudness over the peak: near 1 a held note, low a burst that dies away. */
  sustain: number;
  /** Hz, loudness-weighted: how bright it is. */
  centroid: number;
  /** 0 a pure tone … 1 white noise. */
  flatness: number;
  /** Hz of the loudest frequency, median over the tonal windows; 0 if none. */
  pitch: number;
  /** Semitones from start to end of the tonal part: + rises, − falls. */
  glide: number;
}

/** Below this fraction of the loudest window, a window is silence. */
const AUDIBLE = 0.05;
/** Above this flatness a window is noise and has no pitch. */
const TONAL = 0.35;
const LOW_BIN = 3;

export function measure(samples: Float32Array, rate: number): SoundFeatures {
  return measureSpectra(spectra(samples, rate));
}

export function measureSpectra(s: Spectra): SoundFeatures {
  const peak = Math.max(...s.rms, 1e-9);
  const audible = s.rms.flatMap((r, i) => (r >= peak * AUDIBLE ? [i] : []));
  if (audible.length === 0) return { duration: 0, attack: 0, sustain: 0, centroid: 0, flatness: 0, pitch: 0, glide: 0 };
  const first = audible[0];
  const last = audible[audible.length - 1];
  const seconds = (frames: number) => (frames * HOP) / s.rate;

  let weight = 0, centroid = 0, flatness = 0, loud = 0;
  const pitches: number[] = [];
  for (let i = first; i <= last; i++) {
    const mag = s.frames[i];
    const w = s.rms[i];
    let sum = 0, moment = 0, logSum = 0, top = LOW_BIN;
    for (let k = LOW_BIN; k < mag.length; k++) {
      const m = mag[k] + 1e-12;
      sum += m;
      moment += m * binHz(s, k);
      logSum += Math.log(m);
      if (m > mag[top]) top = k;
    }
    const bins = mag.length - LOW_BIN;
    const flat = Math.exp(logSum / bins) / (sum / bins);
    centroid += (moment / sum) * w;
    flatness += flat * w;
    weight += w;
    loud += w / peak;
    if (flat < TONAL && w >= peak * AUDIBLE) pitches.push(binHz(s, top));
  }

  return {
    duration: seconds(last - first + 1),
    attack: seconds(s.rms.indexOf(peak) - first),
    sustain: loud / (last - first + 1),
    centroid: centroid / weight,
    flatness: flatness / weight,
    pitch: median(pitches),
    glide: glide(pitches),
  };
}

/** The line fitted through the pitch in semitones, end minus start: a median of each end would cut the glide short. */
function glide(pitches: number[]): number {
  const n = pitches.length;
  if (n < 3) return 0;
  const ys = pitches.map((p) => 12 * Math.log2(p));
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  ys.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  return (num / den) * (n - 1);
}

/**
 * How far two sounds are apart, each measure scaled to about one unit for a
 * difference a listener would call different. Near 0 is alike.
 */
export function distance(a: SoundFeatures, b: SoundFeatures): number {
  const log2 = (x: number) => Math.log2(Math.max(x, 1e-3));
  const parts = [
    log2(a.duration) - log2(b.duration),
    log2(a.centroid) - log2(b.centroid),
    (a.flatness - b.flatness) / 0.2,
    (a.glide - b.glide) / 12,
    (a.attack - b.attack) / 0.1,
    (a.sustain - b.sustain) / 0.15,
  ];
  return Math.hypot(...parts);
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
}
