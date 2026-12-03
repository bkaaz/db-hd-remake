/**
 * Real time, spent in whole game frames of 1/60 s. Everything the game knows —
 * animation timings, hitstop, the input buffer — is counted in frames, so the
 * same fight must play identically at 60Hz and at 144Hz.
 *
 * Separate from the loop because of the snap: the monitor's frames arrive with
 * a jitter of a fraction of a millisecond, and without it two 120Hz frames add
 * up to just under or just over one game frame at random — a step after two
 * monitor frames, then after three, which the eye sees as a stutter.
 */

const FRAME_MS = 1000 / 60;

/**
 * Time owed this close to a whole number of frames is that number. Wider than
 * the browser's jitter (its clock ticks in 0.1ms), narrower than any common
 * refresh rate's remainder (144Hz comes closest, at 1.39ms) — 1ms let 144Hz
 * gain a frame every few seconds.
 */
const SNAP_MS = 0.5;

/** Ten seconds of catch-up. Unreachable in practice: Pixi caps a lump at 100ms. */
const MAX_OWED = 600;

export class FrameClock {
  /** In frames rather than ms, so a snapped debt is a whole number and stays one. */
  private owed = 0;

  /** Real time gone by since the last call. */
  pass(ms: number): void {
    const owed = Math.min(this.owed + ms / FRAME_MS, MAX_OWED);
    const whole = Math.round(owed);
    this.owed = Math.abs(owed - whole) * FRAME_MS < SNAP_MS ? whole : owed;
  }

  /** Whether a game frame is owed — taken if so. */
  take(): boolean {
    if (this.owed < 1) return false;
    this.owed -= 1;
    return true;
  }

  /** Nothing is owed: the time a scene spent loading is not frames it must play. */
  forget(): void {
    this.owed = 0;
  }
}
