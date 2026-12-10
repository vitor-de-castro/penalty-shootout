import { TOP, W } from "../game/constants";
import type { Team } from "../game/types";

/* ---------- crowd ---------- */

export const PALETTE = ["#ef4444", "#3b82f6", "#f59e0b", "#22c55e", "#e5e7eb", "#a855f7", "#14b8a6"];
export const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
export interface Fan { x: number; y: number; c: number; k: number; s: number; ph: number; arm: boolean }

export const FANS: Fan[] = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const fans: Fan[] = [];
  for (let row = 0; row < 4; row++) {
    for (let x = (row % 2) * 7; x < W + 10; x += 15) {
      fans.push({
        x: x + rnd() * 4, y: -5 + row * 17, c: rnd(),
        k: Math.floor(rnd() * PALETTE.length), s: Math.floor(rnd() * SKINS.length),
        ph: rnd() * 6.28, arm: rnd() < 0.6,
      });
    }
  }
  return fans;
})();

export function drawCrowd(ctx: CanvasRenderingContext2D, now: number, level: number, mine: Team, other: Team) {
  ctx.fillStyle = "#08200f";
  ctx.fillRect(0, -TOP, W, 62 + TOP);
  for (const f of FANS) {
    const bob = Math.sin(now / 260 + f.ph) * 1.2 + level * Math.abs(Math.sin(now / 110 + f.ph)) * 7;
    const y = f.y - bob;
    const color = f.c < 0.3 ? mine.shirt : f.c < 0.45 ? other.shirt : PALETTE[f.k];
    const skin = SKINS[f.s];
    if (level > 0.15 && f.arm) {
      ctx.strokeStyle = skin;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x - 5, y + 7); ctx.lineTo(f.x - 8, y - 9 * level);
      ctx.moveTo(f.x + 5, y + 7); ctx.lineTo(f.x + 8, y - 9 * level);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillRect(f.x - 5, y + 4, 10, 13);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(f.x, y, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  // waving flags
  const flags = [90, 250, 560, 715];
  flags.forEach((fx, i) => {
    const wave = Math.sin(now / 150 + fx) * 3;
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, 60); ctx.lineTo(fx, 16); ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? mine.shirt : other.shirt;
    ctx.beginPath();
    ctx.moveTo(fx, 16); ctx.lineTo(fx + 24 + wave, 20 + wave * 0.4); ctx.lineTo(fx, 30);
    ctx.closePath(); ctx.fill();
  });
}
