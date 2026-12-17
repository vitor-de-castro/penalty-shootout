import { DIVES } from "../game/config";
import { CHIP_LAG, GOAL, H, KICK_MS, RESULT_MS, RUNUP_MS, SAVE_MS, SPOT, TOP, W, CH } from "../game/constants";
import { diveProgress, keeperPose, nearestDive, powerAt } from "../game/engine";
import { clamp, lerp } from "../game/math";
import { GK_IDX, keeperHair, numberOn, pickKeeperKit, seededRandom } from "../game/teams";
import type { Game, Particle, Point, Team } from "../game/types";
import { drawBall } from "./ball";
import { drawCel } from "./cel";
import type { KeeperStyle } from "../game/teams";
import { drawCountdown, drawMeter, drawReticle } from "./hud";
import { NO_MOOD, drawKeeper, drawTaker, type Mood } from "./people";
import { drawFrame, drawNet, drawPitch } from "./pitch";

type Ref<T> = { current: T };

/** Everything the scene needs that lives outside React state: refs owned by App. */
export interface SceneRefs {
  g: Ref<Game>;
  teamRef: Ref<Team>;
  viewW: Ref<number>;
  lastNow: Ref<number>;
  particles: Ref<Particle[]>;
  trail: Ref<{ x: number; y: number; r: number }[]>;
  doneAt: Ref<number>;
  lastGk: Ref<string[]>;
  swapArm: Ref<boolean>;
  swapFor: Ref<number>;
  online: Ref<{ host: boolean; round: number }>;
}

/** Draws one frame of the pitch, players, ball and HUD overlays. */
export function drawScene(ctx: CanvasRenderingContext2D, now: number, r: SceneRefs): void {
  const { g, teamRef, viewW, lastNow, particles, trail, doneAt, lastGk, swapArm, swapFor } = r;
  const onl = r.online;
  const s = g.current;
  const mine = s.myKit ?? teamRef.current;
  const other = s.cpuTeam;
  const kicker = s.turn === "you" ? mine : other;
  let kit = kicker;
  // goalkeeper kits: new colours every match and round, never the same as the shooter's kit
  if (!s.gk) {
    if (s.mode === "online") {
      // both phones draw the same colours: host team first, from a seed they share
      const hostFirst = onl.current.host;
      const rnd = seededRandom(`${hostFirst ? mine.name : other.name}|${hostFirst ? other.name : mine.name}|${onl.current.round}`);
      const a = pickKeeperKit(hostFirst ? mine : other, hostFirst ? other : mine, [], rnd);
      const b = pickKeeperKit(hostFirst ? other : mine, hostFirst ? mine : other, [a], rnd);
      s.gk = hostFirst ? { mine: a, theirs: b } : { mine: b, theirs: a };
    } else {
      const m = pickKeeperKit(mine, other, lastGk.current);
      s.gk = { mine: m, theirs: pickKeeperKit(other, mine, [...lastGk.current, m]) };
    }
    lastGk.current = [s.gk.mine, s.gk.theirs];
  }
  if (s.takerIdx === GK_IDX) {
    const gk = s.turn === "you" ? s.gk.mine : s.gk.theirs;
    kit = { ...kicker, shirt: gk, stripe: undefined, check: undefined, shorts: "#1f2937", socks: "#e5e7eb", num: numberOn(gk) };
  }
  const keeperColor = s.turn === "you" ? s.gk.theirs : s.gk.mine;
  const el = now - s.t0;
  const dt = Math.min(0.05, (now - lastNow.current) / 1000);
  lastNow.current = now;

  ctx.clearRect(0, 0, W, CH);
  ctx.save();
  const hitIt = s.outcome === "goal" || s.outcome === "post" || s.outcome === "bar";
  const sh = s.phase === "result" && hitIt && el < 280 ? (1 - el / 280) * 4 : 0;
  ctx.translate(-(W - viewW.current) / 2 + (Math.random() - 0.5) * sh * 2, TOP + (Math.random() - 0.5) * sh * 2);
  const level = s.cheerPower * clamp(1 - (now - s.cheerT) / 2600);
  drawPitch(ctx, now, level, mine, other, viewW.current);
  drawNet(ctx);

  // keeper
  let pose: ReturnType<typeof keeperPose> = { x: 400, y: 195, rot: 0, raise: 0, kind: "stay" };
  if (s.phase === "flight") pose = keeperPose(s.dive, diveProgress(el - (s.chip ? CHIP_LAG : 0)));
  else if (s.phase === "result") pose = keeperPose(s.dive, diveProgress(s.flightMs + el - (s.chip ? CHIP_LAG : 0)));
  else if (s.phase === "done") pose = keeperPose(s.dive, 1);
  else { pose.x = 400 + Math.sin(now / 220) * 8; pose.y = 195 + Math.sin(now / 300) * 2; }
  const keeperTeam = s.turn === "you" ? other : mine;
  const keeperLook = { ...keeperTeam.squad[GK_IDX], ...keeperHair(keeperTeam.name, keeperColor, keeperTeam.squad[GK_IDX].skin) };
  // poses are rounded to a few steps so the cel-shaded sprite can be reused from a cache
  const qRot = Math.round(pose.rot * 20) / 20, qRaise = Math.round(pose.raise * 20) / 20;
  const qNow = Math.round(now / 160 / (Math.PI / 8)) * (Math.PI / 8) * 160; // the glove bob, in 16 steps
  const keeperNum = numberOn(keeperColor);
  // every dive picks which hand reaches for the ball
  if (s.phase === "flight" && swapFor.current !== s.t0) { swapFor.current = s.t0; swapArm.current = Math.random() < 0.5; }
  const otherHand = swapArm.current && (pose.kind === "high" || pose.kind === "low");
  drawCel(ctx, `k|${keeperColor}|${keeperLook.skin}|${keeperLook.hair}|${keeperLook.style}|${qRot}|${qRaise}|${pose.kind}|${otherHand ? "L" : "R"}|${pose.raise < 0.05 ? qNow % (Math.PI * 160 * 2) : 0}`, pose.x, pose.y, 230, 220, 115, 125,
    (c, ax, ay) => drawKeeper(c, ax, ay, qRot, qRaise, pose.kind, qNow, keeperColor, keeperLook.skin, keeperLook.hair, keeperNum, otherHand, keeperLook.style as KeeperStyle));
  drawFrame(ctx);

  // taker
  let scored = s.outcome === "goal" && (s.phase === "result" || s.phase === "done");
  // how the shooter feels: hands on head after a miss, slumped shoulders if his side lost the match
  let mood: Mood = NO_MOOD;
  if (s.phase === "done") {
    if (!doneAt.current) doneAt.current = now;
    // survival ends on a miss and practice below 3 goals counts as a poor round; versus modes compare the score
    const lost = s.mode === "survival" ? true : s.mode === "shots" ? s.you < 3 : s.turn === "you" ? s.you < s.cpu : s.cpu < s.you;
    if (lost) {
      scored = false;
      const ramp = clamp((now - doneAt.current) / 600);
      mood = { hands: s.outcome === "goal" ? 0 : 1 - clamp((now - doneAt.current) / 350), slump: ramp };
    }
  } else {
    doneAt.current = 0;
    if (s.phase === "result" && s.outcome !== "goal") mood = { hands: clamp(el / 260), slump: 0 };
  }
  let tx = 300, ty = 506, swing = 0, kick: number | null = null, celebrate = 0;
  if (s.phase === "runup") {
    const p = clamp(el / RUNUP_MS);
    tx = lerp(300, 362, p);
    ty = lerp(506, 452, p);
    swing = el * 0.022;
    if (el > RUNUP_MS - KICK_MS) kick = clamp((el - (RUNUP_MS - KICK_MS)) / KICK_MS);
  } else if (s.phase === "flight" || s.phase === "result" || s.phase === "done") {
    tx = 362; ty = 438; kick = 1;
    if (scored) {
      celebrate = 1;
      if (s.phase === "result" && el < 1300) ty -= Math.abs(Math.sin(el / 140)) * 20;
    }
  }
  const preKick = s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" || s.phase === "runup";

  // ball
  let bx = SPOT.x, by = SPOT.y, br = 11, spin = 0;
  let shadow: Point | undefined;
  if (s.phase === "flight") {
    const p = clamp(el / s.flightMs);
    bx = lerp(SPOT.x, s.target.x, p) + s.shotCurve * 70 * Math.sin(Math.PI * p);
    const ground = lerp(SPOT.y, s.target.y, p);
    by = ground - Math.sin(Math.PI * p) * (s.chip ? 150 : lerp(95, 45, s.power));
    br = lerp(11, 6.5, p);
    spin = p * 14 * (s.shotCurve === 0 ? 1 : 2.2);
    shadow = { x: bx, y: ground + 8 };
  } else if (s.phase === "result" || s.phase === "done") {
    const d = s.phase === "done" ? RESULT_MS : el;
    br = 6.5;
    spin = 14 + d * 0.01;
    if (s.outcome === "goal") {
      bx = s.target.x;
      by = Math.min(s.target.y + d * 0.02, GOAL.y + GOAL.h - 6);
    } else if (s.outcome === "saved") {
      const dir = s.target.x >= s.dive.x ? 1 : -1;
      bx = s.target.x + dir * d * 0.1;
      by = Math.min(s.target.y + d * 0.06, 270);
    } else if (s.outcome === "post" || s.outcome === "bar") {
      bx = s.target.x + (SPOT.x - s.target.x) * d * 0.0004;
      by = s.target.y + (SPOT.y - s.target.y) * d * 0.0006;
    } else {
      bx = s.target.x + (s.target.x - 400) * d * 0.0004;
      by = s.target.y - d * 0.04;
      br = Math.max(3.5, 6.5 - d * 0.002);
    }
  }

  if (s.phase === "flight") {
    trail.current.push({ x: bx, y: by, r: br });
    if (trail.current.length > 9) trail.current.shift();
    trail.current.forEach((p, i, a) => {
      ctx.fillStyle = `rgba(255,255,255,${(i / a.length) * 0.3})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.35 + 0.5 * (i / a.length)), 0, Math.PI * 2); ctx.fill();
    });
  } else trail.current.length = 0;
  if (preKick) drawBall(ctx, bx, by, br, spin);
  const player = kicker.squad[s.takerIdx];
  const moving = s.phase === "runup" && kick === null;
  const sc = player.h;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(tx, ty + 2 * sc, 26 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.fill();
  const kickArg = s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" ? null : kick;
  const q = (v: number, n: number) => Math.round(v * n) / n;
  const qSwing = q(swing, 4), qKick = kickArg === null ? -1 : q(kickArg, 12), qCel = q(celebrate, 10), qHands = q(mood.hands, 10), qSlump = q(mood.slump, 10);
  drawCel(ctx, `t|${kit.name}|${kit.shirt}|${kit.shorts}|${kit.socks}|${kit.num}|${kit.stripe ?? ""}|${kit.check ?? ""}|${player.n}|${player.skin}|${player.hair}|${player.style}|${player.boots}|${sc}|${moving ? qSwing : 0}|${qKick}|${qCel}|${qHands}|${qSlump}`,
    tx, ty, 150 * sc, 190 * sc, 75 * sc, 165 * sc,
    (c, ax, ay) => drawTaker(c, ax, ay, sc, moving ? qSwing : 0, kickArg === null ? null : qKick, kit, qCel, player, moving, 0, { hands: qHands, slump: qSlump }, false));
  if (!preKick) drawBall(ctx, bx, by, br, spin, shadow);

  if (s.phase === "aim") drawReticle(ctx, s.hover.x, s.hover.y, "#fde047");
  if (s.phase === "power") {
    // dotted preview of the curved path
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 1; i < 14; i++) {
      const p = i / 14;
      const px = lerp(SPOT.x, s.locked.x, p) + s.curve * 70 * Math.sin(Math.PI * p);
      const py = lerp(SPOT.y, s.locked.y, p) - Math.sin(Math.PI * p) * 60;
      ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    drawReticle(ctx, s.locked.x, s.locked.y, "#4ade80");
  }
  if (s.phase === "save") {
    // the six places you can dive to; the closest one to the pointer lights up
    const hot = nearestDive(s.hover);
    for (const d of DIVES) {
      const on = d === hot;
      ctx.fillStyle = on ? "rgba(253,224,71,0.45)" : "rgba(255,255,255,0.14)";
      ctx.strokeStyle = on ? "#fde047" : "rgba(255,255,255,0.6)";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(d.x, d.y, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  // confetti
  for (const p of particles.current) {
    p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  particles.current = particles.current.filter((p) => p.life > 0 && p.y < H + 10);
  ctx.restore();

  // soft vignette
  ctx.save();
  ctx.translate(0, TOP);

  if (s.phase === "power") drawMeter(ctx, viewW.current / 2, powerAt(now, s.t0));
  if (s.phase === "save") drawCountdown(ctx, viewW.current / 2, clamp(1 - el / SAVE_MS));
  ctx.restore();
}
