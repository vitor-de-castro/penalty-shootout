import type { Point } from "../game/types";

export function pentagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// A proper football: shaded sphere, black pentagons, seams, rolling with the spin
export function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, shadow?: Point) {
  if (shadow) {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  const base = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  base.addColorStop(0, "#ffffff");
  base.addColorStop(0.65, "#eceff3");
  base.addColorStop(1, "#aab2bd");
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(Math.sin(spin * 0.8) * r * 0.22, Math.cos(spin * 0.6) * r * 0.14);
  ctx.fillStyle = "#1b1f27";
  ctx.strokeStyle = "rgba(40,46,58,0.85)";
  ctx.lineWidth = Math.max(0.6, r * 0.07);
  pentagon(ctx, 0, 0, r * 0.34, spin);
  ctx.fill();
  const outer = (k: number, j: number) => {
    const th = spin + (k * 2 * Math.PI) / 5;
    const a = th + Math.PI + (j * 2 * Math.PI) / 5;
    return { x: Math.cos(th) * r * 0.92 + Math.cos(a) * r * 0.3, y: Math.sin(th) * r * 0.92 + Math.sin(a) * r * 0.3 };
  };
  for (let k = 0; k < 5; k++) {
    const th = spin + (k * 2 * Math.PI) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(th) * r * 0.34, Math.sin(th) * r * 0.34);
    ctx.lineTo(Math.cos(th) * r * 0.62, Math.sin(th) * r * 0.62);
    ctx.stroke();
    const from = outer(k, 4), to = outer((k + 1) % 5, 1);
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    pentagon(ctx, Math.cos(th) * r * 0.92, Math.sin(th) * r * 0.92, r * 0.3, th + Math.PI);
    ctx.fill();
  }
  ctx.restore();

  const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
  shade.addColorStop(0, "rgba(255,255,255,0.35)");
  shade.addColorStop(0.5, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = shade;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(15,23,42,0.9)";
  ctx.lineWidth = Math.max(0.8, r * 0.08);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
