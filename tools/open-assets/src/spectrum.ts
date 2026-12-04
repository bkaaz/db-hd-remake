/**
 * A sound cut into short overlapping windows, each turned into the loudness
 * of its frequencies — what both the measurements and the spectrogram read.
 *
 * Its own radix-2 FFT rather than a dependency: this is the only place that
 * needs one, and it runs offline over a few thousand short files.
 */

export const WINDOW = 1024;
export const HOP = 256;

export interface Spectra {
  rate: number;
  /** One per window: magnitudes of bins 0..WINDOW/2. */
  frames: Float32Array[];
  /** One per window: root-mean-square of the samples. */
  rms: number[];
}

export function spectra(samples: Float32Array, rate: number): Spectra {
  const hann = new Float32Array(WINDOW).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WINDOW));
  const frames: Float32Array[] = [];
  const rms: number[] = [];
  for (let start = 0; start + WINDOW <= Math.max(samples.length, WINDOW); start += HOP) {
    const re = new Float64Array(WINDOW);
    const im = new Float64Array(WINDOW);
    let sum = 0;
    for (let i = 0; i < WINDOW; i++) {
      const s = samples[start + i] ?? 0;
      sum += s * s;
      re[i] = s * hann[i];
    }
    fft(re, im);
    const mag = new Float32Array(WINDOW / 2 + 1);
    for (let k = 0; k < mag.length; k++) mag[k] = Math.hypot(re[k], im[k]);
    frames.push(mag);
    rms.push(Math.sqrt(sum / WINDOW));
    if (start + WINDOW >= samples.length) break;
  }
  return { rate, frames, rms };
}

export const binHz = (s: Spectra, bin: number): number => (bin * s.rate) / WINDOW;

/** In place; `re.length` a power of two. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}
