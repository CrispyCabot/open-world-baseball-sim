type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** The Misters Pizza mascot: a black and white dog's face holding a slice, centered on (x, y) with radius r. */
export function paintDog(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = r * 0.06;
  ctx.strokeStyle = '#111111';
  ctx.fillStyle = '#111111';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.78, -r * 0.1, r * 0.32, r * 0.62, side * -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.72, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.22, r * 0.26, r * 0.22, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.12, -r * 0.8);
  ctx.quadraticCurveTo(0, -r * 0.3, r * 0.12, -r * 0.8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.22, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(r * 0.28, -r * 0.22, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, r * 0.15, r * 0.17, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, r * 0.27);
  ctx.lineTo(0, r * 0.4);
  ctx.moveTo(-r * 0.22, r * 0.42);
  ctx.quadraticCurveTo(0, r * 0.55, r * 0.22, r * 0.42);
  ctx.stroke();
  ctx.translate(r * 0.3, r * 0.52);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#d9a35b';
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r * 0.08);
  ctx.lineTo(r * 0.62, -r * 0.2);
  ctx.lineTo(r * 0.62, r * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3d36b';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.05);
  ctx.lineTo(r * 0.52, -r * 0.13);
  ctx.lineTo(r * 0.52, r * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8302a';
  for (const [px, py] of [
    [0.22, -0.05],
    [0.4, -0.06],
    [0.42, 0.04],
  ] as const) {
    ctx.beginPath();
    ctx.arc(r * px, r * py, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A wide sign: the dog on the left, MISTERS PIZZA on the right, red and white. */
export function pizzaSign(): Painter {
  return (ctx, w, h) => {
    ctx.fillStyle = '#c8302a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#111111';
    ctx.fillRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(h * 0.62, h / 2, h * 0.44, 0, Math.PI * 2);
    ctx.fill();
    paintDog(ctx, h * 0.62, h / 2, h * 0.36);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * 0.36)}px system-ui, sans-serif`;
    ctx.fillText('MISTERS', h * 1.2 + (w - h * 1.2) / 2, h * 0.34);
    ctx.fillStyle = '#f3d36b';
    ctx.font = `900 ${Math.round(h * 0.3)}px system-ui, sans-serif`;
    ctx.fillText('PIZZA', h * 1.2 + (w - h * 1.2) / 2, h * 0.72);
  };
}

/** The dog alone on a white disc in a red ring, for a big square badge on the wall. */
export function dogBadge(): Painter {
  return (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = Math.min(w, h) / 2;
    ctx.fillStyle = '#c8302a';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    paintDog(ctx, w / 2, h / 2 - r * 0.04, r * 0.66);
  };
}
