/** The middles an aura goes out from, marked over him in the Aura lab. */

/** Each middle a dark disc, to be seen on his px, ringed in its kind's colour: cyan by his feet (flames up only), orange added for a thin part or a far end, magenta a heap of his px. */
export function markMiddles(ctx: CanvasRenderingContext2D, middles: { at: [number, number]; upOnly: boolean; added: boolean }[], padX: number, padY: number, zoom: number): void {
  for (const { at: [cx, cy], upOnly, added } of middles) {
    const colour = upOnly ? "#00e0ff" : added ? "#ff9000" : "#ff00ff";
    const x = (cx + padX) * zoom, y = (cy + padY) * zoom;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(10, 10, 20, 0.75)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, 2 * Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}
