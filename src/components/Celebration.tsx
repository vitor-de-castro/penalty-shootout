import { useEffect, useRef } from "react";

import { drawCup } from "../canvas/cup";
import { drawTaker } from "../canvas/people";
import { GK_IDX } from "../game/teams";
import type { Team } from "../game/types";

// The players lift the trophy: fireworks, confetti and the whole squad jumping
export function Celebration({ team }: { team: Team }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const W = 800, H = 400, GROUND = 350;
    const colours = [team.shirt, team.shorts, "#facc15", "#f8fafc", team.num, "#f97316"];
    const bits = Array.from({ length: 130 }, () => ({ x: Math.random() * W, y: Math.random() * H, vy: 50 + Math.random() * 90, ph: Math.random() * 6, c: colours[Math.floor(Math.random() * colours.length)], s: 4 + Math.random() * 5 }));
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; c: string }[] = [];
    const lineup = [team.squad[3], team.squad[1], team.squad[5], team.squad[0], team.squad[2], team.squad[4], team.squad[GK_IDX]];
    const gkKit: Team = { ...team, shirt: team.keeper, stripe: undefined, check: undefined, shorts: "#1f2937", socks: "#e5e7eb", num: "#111827" };
    let raf = 0, last = performance.now(), nextBurst = 0;
    const t0 = last;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, "#070b24"); sky.addColorStop(1, "#1d3a66");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // floodlight beams
      for (const [bx, dir] of [[90, 1], [710, -1]] as const) {
        ctx.fillStyle = "rgba(255,255,230,0.07)";
        ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + dir * (180 + Math.sin(t) * 30), GROUND); ctx.lineTo(bx + dir * 20, GROUND); ctx.closePath(); ctx.fill();
      }
      // fireworks
      if (t >= nextBurst) {
        nextBurst = t + 0.5 + Math.random() * 0.6;
        const x = 120 + Math.random() * 560, y = 50 + Math.random() * 110, c = ["#fde047", "#f472b6", "#60a5fa", "#4ade80", "#fff"][Math.floor(Math.random() * 5)];
        for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, v = 60 + Math.random() * 90; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1, c }); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 80 * dt;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // pitch
      const grass = ctx.createLinearGradient(0, GROUND - 30, 0, H);
      grass.addColorStop(0, "#14532d"); grass.addColorStop(1, "#1f7a43");
      ctx.fillStyle = grass; ctx.fillRect(0, GROUND - 30, W, H - GROUND + 30);
      // glow behind the trophy
      const glow = ctx.createRadialGradient(400, 120, 6, 400, 120, 90);
      glow.addColorStop(0, "rgba(253,224,71,0.5)"); glow.addColorStop(1, "rgba(253,224,71,0)");
      ctx.fillStyle = glow; ctx.fillRect(250, 0, 300, 300);
      // the squad, jumping with their arms up. The captain, #10, holds the trophy.
      const xs = [105, 200, 295, 400, 505, 600, 695];
      lineup.forEach((p, i) => {
        const captain = i === 3;
        const hop = Math.max(0, Math.sin(t * 6 + i * 1.3)) * (captain ? 16 : 26);
        drawTaker(ctx, xs[i], GROUND + (captain ? 10 : 0) - hop, captain ? 1.15 : 1.02, 0, null, i === 6 ? gkKit : team, 1, p, false, captain ? 1 : 0);
      });
      const handsY = GROUND + 10 - Math.max(0, Math.sin(t * 6 + 3.9)) * 16 - 127 * 1.15;
      drawCup(ctx, 400, handsY + 8, 72, Math.sin(t * 3) * 0.05);
      // confetti
      for (const b of bits) {
        const y = (b.y + t * b.vy) % (H + 20);
        ctx.fillStyle = b.c;
        ctx.save();
        ctx.translate(b.x + Math.sin(t * 2 + b.ph) * 14, y);
        ctx.rotate(t * 3 + b.ph);
        ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [team]);
  return <canvas ref={ref} className="celebration" width={800} height={400} aria-label={`${team.name} celebrate with the World Cup trophy`} />;
}
