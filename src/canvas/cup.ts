
// The FIFA World Cup, cartoonised: the golden globe held up by two spiralling figures, on a base
// with malachite green bands. One set of shapes drives both the SVG icon and the canvas version.
export const CUP_BODY = "M20 100 C22 92 25 88 25 82 C22 72 14 66 12 53 C10 45 12 38 16 33 L22 40 C26 46 34 46 38 40 L44 33 C48 38 50 45 48 53 C46 66 38 72 35 82 C35 88 38 92 40 100 Z";
export const CUP_BLOBS = [
  "M19 13 C23 10 28 13 27 18 C26 22 29 25 27 30 C25 34 21 32 21 28 C20 24 15 22 17 18 Z",
  "M34 10 C38 8 43 11 41 15 C39 18 42 21 39 24 C35 26 33 21 34 17 Z",
  "M36 30 C40 27 44 30 42 34 C40 37 36 35 36 30 Z",
];
export const CUP_ARMS = "M16 33 C20 42 24 54 25 66 M44 33 C40 42 36 54 35 66";
export const CUP_BASE = [
  { d: "M20 100 H40 L41 108 H19 Z", green: true },
  { d: "M18 108 H42 V111 H18 Z", green: false },
  { d: "M18 111 H42 L45 124 H15 Z", green: true },
  { d: "M15 124 H45 V126 H15 Z", green: false },
];

export function drawCup(ctx: CanvasRenderingContext2D, cx: number, bottom: number, h: number, sway: number) {
  ctx.save();
  ctx.translate(cx, bottom);
  ctx.rotate(sway);
  ctx.scale(h / 126, h / 126);
  ctx.translate(-30, -126);
  const gold = ctx.createLinearGradient(12, 0, 48, 0);
  gold.addColorStop(0, "#a86a0c"); gold.addColorStop(0.3, "#fde68a"); gold.addColorStop(0.6, "#f5b301"); gold.addColorStop(1, "#8a540a");
  const green = ctx.createLinearGradient(15, 0, 45, 0);
  green.addColorStop(0, "#07452a"); green.addColorStop(0.4, "#1aa26a"); green.addColorStop(1, "#06402a");
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#6b4204";
  ctx.lineWidth = 1.3;
  const globe = ctx.createRadialGradient(23, 17, 1, 30, 24, 21);
  globe.addColorStop(0, "#fff6c2"); globe.addColorStop(0.45, "#f5b301"); globe.addColorStop(1, "#8a540a");
  ctx.fillStyle = globe;
  ctx.beginPath(); ctx.arc(30, 24, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#9a5f08"; ctx.globalAlpha = 0.55;
  for (const d of CUP_BLOBS) ctx.fill(new Path2D(d));
  ctx.globalAlpha = 0.65; ctx.fillStyle = "#fffbe0";
  ctx.beginPath(); ctx.ellipse(22, 14, 5, 3, -Math.PI / 6, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  const body = new Path2D(CUP_BODY);
  ctx.fillStyle = gold; ctx.fill(body); ctx.stroke(body);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(30, 48, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 0.6; ctx.stroke(new Path2D(CUP_ARMS)); ctx.globalAlpha = 1;
  ctx.lineWidth = 0.9;
  for (const p of CUP_BASE) {
    const path = new Path2D(p.d);
    ctx.fillStyle = p.green ? green : gold; ctx.strokeStyle = p.green ? "#07452a" : "#6b4204";
    ctx.fill(path); ctx.stroke(path);
  }
  ctx.restore();
}
