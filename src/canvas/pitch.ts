import { BOT, GOAL, H, SPOT, TOP, W } from "../game/constants";
import { live } from "../game/live";
import type { Team } from "../game/types";
import { drawCrowd } from "./crowd";

/* ---------- drawing helpers ---------- */

/** Throw the saved pictures away so they are painted again. Phones can drop the memory of hidden canvases. */
export function resetLayers() { staticLayer = null; crowdLayer = null; crowdKey = ""; netLayer = null; }

let staticLayer: HTMLCanvasElement | null = null;
let crowdLayer: HTMLCanvasElement | null = null;
let crowdKey = "";
const CROWD_H = 64 + TOP;

/**
 * The stadium never changes, so everything except the fans is painted once. The fans wave, so their strip is
 * repainted about 20 times a second (it looks the same, costs a third), then both are copied, visible part only.
 */
export function drawPitch(ctx: CanvasRenderingContext2D, now: number, level: number, mine: Team, other: Team, viewW = W) {
  if (!staticLayer) {
    staticLayer = document.createElement("canvas");
    staticLayer.width = W; staticLayer.height = H + TOP + BOT;
    const c = staticLayer.getContext("2d")!;
    c.translate(0, TOP);
    paintStatic(c);
    crowdLayer = document.createElement("canvas");
    crowdLayer.width = W; crowdLayer.height = CROWD_H;
  }
  const key = `${Math.floor(now / 50)}|${Math.round(level * 20)}|${mine.name}|${other.name}`;
  if (key !== crowdKey) {
    crowdKey = key;
    const c = crowdLayer!.getContext("2d")!;
    c.clearRect(0, 0, W, CROWD_H);
    c.save();
    c.translate(0, TOP);
    c.fillStyle = "#0c3a20";
    c.fillRect(0, -TOP, W, 240 + TOP);
    drawCrowd(c, now, level, mine, other);
    c.restore();
  }
  const sx = Math.max(0, Math.floor((W - viewW) / 2) - 12), sw = Math.min(W - sx, viewW + 24);
  ctx.drawImage(crowdLayer!, sx, 0, sw, CROWD_H, sx, -TOP, sw, CROWD_H);
  ctx.drawImage(staticLayer, sx, 0, sw, H + TOP + BOT, sx, -TOP, sw, H + TOP + BOT);
}

function paintStatic(ctx: CanvasRenderingContext2D) {
  // floodlight glow
  for (const gx of [70, W - 70]) {
    const glow = ctx.createRadialGradient(gx, 0, 10, gx, 0, 260);
    glow.addColorStop(0, "rgba(255,255,230,0.22)");
    glow.addColorStop(1, "rgba(255,255,230,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, -TOP, W, 240 + TOP);
  }
  // advertising boards
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 60, W, 28);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(0, 60, W, 2);
  for (let x = 10, i = 0; x < W; x += 120, i++) {
    ctx.fillStyle = i % 2 === 0 ? "#2563eb" : "#475569";
    ctx.fillRect(x, 67, 90, 14);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(x + 10, 72, 40, 4);
  }

  // grass with mowing stripes that get wider towards the camera
  const grass = ctx.createLinearGradient(0, 240, 0, H);
  grass.addColorStop(0, "#15803d");
  grass.addColorStop(1, "#166534");
  ctx.fillStyle = grass;
  ctx.fillRect(0, 240, W, H - 240 + BOT);
  const bands = 8;
  for (let k = 0; k < bands; k += 2) {
    const y0 = 240 + (H - 240) * Math.pow(k / bands, 1.5);
    const y1 = 240 + (H - 240) * Math.pow((k + 1) / bands, 1.5);
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fillRect(0, y0, W, y1 - y0);
  }

  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 240); ctx.lineTo(W, 240); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(150, 240); ctx.lineTo(128, 300); ctx.lineTo(672, 300); ctx.lineTo(650, 240); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.ellipse(SPOT.x, SPOT.y + 12, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
  // soft darkening towards the edges (baked in once; it sits under the players, which is hardly noticeable)
  const vg = ctx.createRadialGradient(W / 2, H * 0.5 + 10, 190, W / 2, H * 0.5 + 10, 480);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, -TOP, W, H + TOP + BOT);
}

// Where the ball last hit the net, so the net can ripple outwards from that spot
export function netPush(px: number, py: number): [number, number] {
  if (!live.netRipple) return [0, 0];
  const dt = (performance.now() - live.netRipple.t0) / 1000;
  if (dt > 1.6) return [0, 0];
  const dx = px - live.netRipple.x, dy = py - live.netRipple.y;
  const dist = Math.hypot(dx, dy) || 1;
  const amp = 9 * Math.exp(-dist / 70) * Math.exp(-dt * 2.6) * Math.sin(dist / 8 - dt * 20);
  return [(dx / dist) * amp, (dy / dist) * amp];
}

// Goal net with depth: a smaller back panel, side and roof nets
function paintNet(ctx: CanvasRenderingContext2D) {
  const { x, y, w, h } = GOAL;
  const inset = 26, rise = 14;
  const bx = x + inset, by = y + rise, bw = w - inset * 2, bh = h - rise;
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(bx + bw, by); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.lineTo(bx, by + bh); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1;
  for (let gx = bx; gx <= bx + bw; gx += 14) {
    ctx.beginPath();
    for (let gy = by; gy <= by + bh + 0.1; gy += 6) { const [ox, oy] = netPush(gx, gy); if (gy === by) ctx.moveTo(gx + ox, gy + oy); else ctx.lineTo(gx + ox, gy + oy); }
    ctx.stroke();
  }
  for (let gy = by; gy <= by + bh; gy += 14) {
    ctx.beginPath();
    for (let gx = bx; gx <= bx + bw + 0.1; gx += 6) { const [ox, oy] = netPush(gx, gy); if (gx === bx) ctx.moveTo(gx + ox, gy + oy); else ctx.lineTo(gx + ox, gy + oy); }
    ctx.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(x + (w * i) / 8, y); ctx.lineTo(bx + (bw * i) / 8, by); ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + (h * i) / 6); ctx.lineTo(bx, by + (bh * i) / 6);
    ctx.moveTo(x + w, y + (h * i) / 6); ctx.lineTo(bx + bw, by + (bh * i) / 6);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.strokeRect(bx, by, bw, bh);
}

let netLayer: HTMLCanvasElement | null = null;
const NET_PAD = 4;

/** While the net is still, a picture of it is reused; only a rippling net is redrawn line by line. */
export function drawNet(ctx: CanvasRenderingContext2D) {
  const rippling = live.netRipple && performance.now() - live.netRipple.t0 <= 1600;
  if (rippling) return paintNet(ctx);
  if (!netLayer) {
    netLayer = document.createElement("canvas");
    netLayer.width = GOAL.w + NET_PAD * 2; netLayer.height = GOAL.h + NET_PAD * 2;
    const c = netLayer.getContext("2d")!;
    c.translate(NET_PAD - GOAL.x, NET_PAD - GOAL.y);
    paintNet(c);
  }
  ctx.drawImage(netLayer, GOAL.x - NET_PAD, GOAL.y - NET_PAD);
}

export function drawFrame(ctx: CanvasRenderingContext2D) {
  const { x, y, w, h } = GOAL;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  for (const px of [x, x + w]) { ctx.beginPath(); ctx.ellipse(px, y + h + 3, 15, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const frame = () => {
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h);
  };
  frame();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 8;
  ctx.stroke();
  frame();
  ctx.strokeStyle = "rgba(100,116,139,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
