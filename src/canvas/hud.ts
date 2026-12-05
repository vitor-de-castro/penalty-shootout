export function drawReticle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 24, y); ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 24, y);
  ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 24);
  ctx.stroke();
}

export function drawLabel(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number) {
  ctx.font = "bold 13px system-ui";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(cx - w / 2, y - 14, w, 20);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, cx, y);
}

export function drawMeter(ctx: CanvasRenderingContext2D, cx: number, v: number) {
  const w = 260, h = 18, x = cx - w / 2, y = 16;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  const zones: [number, number, string][] = [
    [0, 0.45, "#f59e0b"], [0.45, 0.745, "#eab308"], [0.745, 0.815, "#22c55e"], [0.815, 1, "#ef4444"],
  ];
  for (const [a, b, c] of zones) {
    ctx.fillStyle = c;
    ctx.fillRect(x + a * w, y, (b - a) * w, h);
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + v * w - 3, y - 6, 6, h + 12);
  drawLabel(ctx, "TAP TO STOP IN THE GREEN", cx, y + h + 26);
}

export function drawCountdown(ctx: CanvasRenderingContext2D, cx: number, frac: number) {
  const w = 260, h = 10, x = cx - w / 2, y = 20;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = frac > 0.3 ? "#22c55e" : "#ef4444";
  ctx.fillRect(x, y, w * frac, h);
  drawLabel(ctx, "YOU'RE THE KEEPER: PICK A DIVE", cx, y + h + 26);
}
