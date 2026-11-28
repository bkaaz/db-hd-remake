/**
 * The AI's dice: a seeded generator (mulberry32), so one seed is one fight's
 * worth of choices — handed over as a number, the same choices again. Never
 * `Math.random`, whose sequence nobody can ask for twice.
 */
export class Random {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** 0 up to, not including, 1. */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** True `p` of the time, 0 to 1. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** A whole number from `min` to `max`, both in. */
  between(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** One of `options`, each as likely as its weight; the first when every weight is 0. */
  pick<T>(options: readonly [T, number][]): T {
    const total = options.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
    let roll = this.next() * total;
    for (const [option, w] of options) if ((roll -= Math.max(0, w)) < 0) return option;
    return options[0][0];
  }
}

/** A seed of the kind the settings hand out: a whole number short enough to read aloud. */
export const newSeed = (): number => 1 + Math.floor(Math.random() * 99999);
