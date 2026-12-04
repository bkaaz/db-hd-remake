/**
 * One image shown the way the game would show it: whole pixels, no
 * smoothing, scaled by an integer — and, given a frame size, played as a
 * strip of frames left to right, top to bottom.
 *
 * A frame width of 0 shows the whole sheet; nothing guesses the grid, since a
 * wrong guess looks like a broken effect. A zoom of 0 fits the frame to the
 * stage: whole multiples when it is smaller, shrunk when it is not.
 */

export interface SheetSettings {
  zoom: number;
  frameW: number;
  frameH: number;
  fps: number;
  background: string;
}

export class SheetPlayer {
  private img: HTMLImageElement | null = null;
  private frame = 0;
  private timer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private stage: HTMLElement,
    private settings: () => SheetSettings,
    private onFrame: (text: string) => void,
  ) {}

  show(url: string): void {
    const img = new Image();
    img.onload = () => {
      this.img = img;
      this.restart();
    };
    img.src = url;
  }

  /** The natural size of what is shown, to offer as a frame size. */
  size(): { w: number; h: number } | null {
    return this.img ? { w: this.img.naturalWidth, h: this.img.naturalHeight } : null;
  }

  restart(): void {
    window.clearInterval(this.timer);
    this.frame = 0;
    this.draw();
    const { fps } = this.settings();
    if (this.frameCount() > 1 && fps > 0) {
      this.timer = window.setInterval(() => {
        this.frame = (this.frame + 1) % this.frameCount();
        this.draw();
      }, 1000 / fps);
    }
  }

  private grid(): { cols: number; rows: number; w: number; h: number } | null {
    const img = this.img;
    if (!img) return null;
    const { frameW, frameH } = this.settings();
    if (frameW <= 0) return { cols: 1, rows: 1, w: img.naturalWidth, h: img.naturalHeight };
    const h = frameH > 0 ? frameH : frameW;
    return {
      cols: Math.max(1, Math.floor(img.naturalWidth / frameW)),
      rows: Math.max(1, Math.floor(img.naturalHeight / h)),
      w: frameW,
      h,
    };
  }

  /** CSS pixels per image pixel; the canvas itself stays at the frame's size. */
  private scale(w: number, h: number): number {
    const { zoom } = this.settings();
    if (zoom > 0) return zoom;
    const fit = Math.min(this.stage.clientWidth / w, this.stage.clientHeight / h);
    return fit >= 1 ? Math.floor(fit) : fit;
  }

  private frameCount(): number {
    const g = this.grid();
    return g ? g.cols * g.rows : 0;
  }

  private draw(): void {
    const g = this.grid();
    const ctx = this.canvas.getContext("2d");
    if (!g || !ctx || !this.img) return;
    const { background } = this.settings();
    if (this.canvas.width !== g.w || this.canvas.height !== g.h) {
      this.canvas.width = g.w;
      this.canvas.height = g.h;
    }
    const scale = this.scale(g.w, g.h);
    this.canvas.style.width = `${g.w * scale}px`;
    this.canvas.style.height = `${g.h * scale}px`;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, g.w, g.h);
    const sx = (this.frame % g.cols) * g.w;
    const sy = Math.floor(this.frame / g.cols) * g.h;
    ctx.drawImage(this.img, sx, sy, g.w, g.h, 0, 0, g.w, g.h);
    this.onFrame(
      `${this.img.naturalWidth}×${this.img.naturalHeight} · frame ${this.frame + 1}/${this.frameCount()}`,
    );
  }
}
