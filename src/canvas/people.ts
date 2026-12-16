import { SLEEVE } from "../game/constants";
import { lerp } from "../game/math";
import type { KeeperStyle } from "../game/teams";
import type { DiveKind, Player, Team } from "../game/types";

/* ----- people: flat colours with a clean dark outline ----- */

export const OUTLINE = "rgba(0,0,0,0.3)";

/** How a player feels, each from 0 to 1: hands on head after a miss, slumped shoulders after losing. */
export interface Mood { hands: number; slump: number }
export const NO_MOOD: Mood = { hands: 0, slump: 0 };

// a limb drawn as a thick line with an outline underneath
export function limb(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number, color: string) {
  ctx.lineCap = "round";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = width + 2.4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// a rectangle with an outline underneath
export function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// A goalkeeper glove: neon cuff, padded palm, four fingers and a thumb. Drawn pointing along the arm.
export function drawGlove(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, side: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(0.68, 0.68);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const ink = "#475569";
  const rr = (rx: number, ry: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.arcTo(rx + w, ry, rx + w, ry + h, r);
    ctx.arcTo(rx + w, ry + h, rx, ry + h, r);
    ctx.arcTo(rx, ry + h, rx, ry, r);
    ctx.arcTo(rx, ry, rx + w, ry, r);
    ctx.closePath();
  };
  // thumb (behind the palm), on the inner side of the hand
  ctx.strokeStyle = ink; ctx.lineWidth = 6.4;
  ctx.beginPath(); ctx.moveTo(-1, side * -6); ctx.lineTo(5.5, side * -10.5); ctx.stroke();
  ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-1, side * -6); ctx.lineTo(5.5, side * -10.5); ctx.stroke();
  // four fingers
  const lens = [7.5, 9.5, 9, 7];
  for (let i = 0; i < 4; i++) {
    const fy = -6.2 + i * 3.45;
    rr(5, fy, lens[i], 3.3, 1.6);
    ctx.fillStyle = "#f8fafc"; ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke();
  }
  // palm with grippy latex pad
  rr(-3, -7, 10.5, 14, 3.2);
  ctx.fillStyle = "#e2e8f0"; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.3; ctx.stroke();
  rr(-1.2, -5, 6.6, 10, 2);
  ctx.fillStyle = "#f8fafc"; ctx.fill();
  ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 0.7; ctx.stroke();
  // neon cuff and strap
  rr(-9.5, -5.2, 7, 10.4, 1.8);
  ctx.fillStyle = "#a3e635"; ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = "#4d7c0f"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.stroke();
  ctx.restore();
}

export function drawKeeper(
  ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, raise: number, kind: DiveKind, now: number,
  color: string, skin: string, hair: string, num = "#1f2937", otherHand = false, style: KeeperStyle = "short",
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // The side of the body that ends up on top in a dive (it reaches furthest)
  const up = rot === 0 ? 0 : rot < 0 ? 1 : -1;
  // legs: thigh, sock, boot. Each pose gives [knee x, knee y, foot x, foot y] per side.
  for (const side of [-1, 1]) {
    const hx = side * 6;
    const top = side === up;
    let tgt: number[] = [0, 28, 0, 45];
    if (kind === "low") tgt = top ? [4 * side, 29, 10 * side, 46] : [-8 * side, 24, -3 * side, 40]; // one leg trails, the other bends
    else if (kind === "high") tgt = top ? [12 * side, 27, 24 * side, 42] : [-4 * side, 30, -6 * side, 46]; // scissor kick
    else if (kind === "jump") tgt = [side * 9, 22, side * 5, 36]; // knees tucked
    else tgt = [side * 5, 28, side * 9, 45]; // set wide, ready to move
    const k = raise;
    const kx = hx + lerp(0, tgt[0], k), ky = lerp(28, tgt[1], k);
    const fx = hx + lerp(0, tgt[2], k), fy = lerp(45, tgt[3], k);
    limb(ctx, hx, 16, kx, ky, 10, skin);
    limb(ctx, kx, ky, fx, fy - 2, 9.5, "#e5e7eb");
    ctx.fillStyle = OUTLINE;
    ctx.beginPath(); ctx.ellipse(fx, fy + 1, 8.2, 5.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.ellipse(fx, fy + 1, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // shorts
  box(ctx, -14, 3, 28, 16, "#1f2937");
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(-1, 10, 2, 9);
  // shirt
  const shirt = () => {
    ctx.beginPath();
    ctx.moveTo(-15, -31); ctx.lineTo(15, -31); ctx.lineTo(13, 6); ctx.lineTo(-13, 6);
    ctx.closePath();
  };
  shirt();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(-5, -32, 10, 4);
  ctx.font = "bold 15px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = num;
  ctx.fillText("1", 0, -8);
  // arms + gloves
  const bob = Math.sin(now / 160) * 3 * (1 - raise);
  for (const side of [-1, 1]) {
    // on a high dive either hand can be the one that reaches the ball
    const top = kind === "high" && otherHand ? side === -up && up !== 0 : side === up;
    let tx: number, ty: number;
    if (kind === "low") {
      // low dive: either both arms stretch out, or only the arm nearest the floor reaches (the other bends in)
      const reach = !otherHand || (side === -up && up !== 0);
      tx = reach ? side * 6 : side * 24; ty = reach ? (side === up ? -86 : -80) : -46;
    }
    else if (kind === "high") { tx = top ? side * 5 : side * 22; ty = top ? -92 : -52; } // one arm reaching, one bent
    else if (kind === "jump") { tx = side * 13; ty = -54; }                          // star jump (hands stay under the bar)
    else { tx = side * 38; ty = -30; }                                               // arms wide
    const gx = lerp(side * 32, tx, raise);
    const gy = lerp(-4 + bob, ty, raise);
    limb(ctx, side * 14, -26, gx, gy, 8, color);
    drawGlove(ctx, gx, gy, Math.atan2(gy + 26, gx - side * 14), side);
  }
  // head: no ears, simple face
  box(ctx, -4, -36, 8, 6, skin);
  ctx.fillStyle = skin;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -43, 9.5, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = hair;
  if (style === "long") { // locks falling on both sides of the face
    ctx.beginPath(); ctx.roundRect(-11, -48, 4.5, 20, 2.2); ctx.roundRect(6.5, -48, 4.5, 20, 2.2); ctx.fill();
  }
  if (style === "buzz") { ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.ellipse(0, -46, 10, 8, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; }
  else if (style !== "bald") {
    ctx.beginPath(); ctx.ellipse(0, -46, 10, 9, 0, Math.PI, 0); ctx.fill();
    if (style === "quiff") { ctx.beginPath(); ctx.ellipse(1, -54, 7, 5, -0.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = "#1f2937";
  ctx.beginPath(); ctx.arc(-3.5, -41.5, 1.3, 0, Math.PI * 2); ctx.arc(3.5, -41.5, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hair;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-5.5, -44.5); ctx.lineTo(-1.8, -44.5);
  ctx.moveTo(1.8, -44.5); ctx.lineTo(5.5, -44.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,50,20,0.7)";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-2.5, -36.5); ctx.lineTo(2.5, -36.5); ctx.stroke();
  ctx.restore();
}

export function drawTaker(
  ctx: CanvasRenderingContext2D, x: number, y: number, sc: number, swing: number, kick: number | null,
  kit: Team, celebrate: number, p: Player, moving: boolean, lift = 0, mood: Mood = NO_MOOD, shadow = true,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (shadow) {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
  }

  // leg angles (a) and knee bends (b)
  let aL: number, aR: number, bL: number, bR: number;
  if (kick === null) {
    if (moving) {
      aL = Math.sin(swing) * 0.7; aR = -aL;
      bL = 0.7 * (0.5 + 0.5 * Math.cos(swing)); bR = 0.7 * (0.5 - 0.5 * Math.cos(swing));
    } else { aL = 0.04; aR = -0.04; bL = 0.05; bR = 0.05; }
  } else {
    const e = 1 - (1 - kick) * (1 - kick);
    aL = 0.05; bL = 0.08;
    const stand = Math.max(celebrate, mood.slump, mood.hands * 0.8); // celebrating, slumped or holding the head: both feet back on the ground
    aR = lerp(lerp(-0.95, 1.15, e), 0.08, stand);
    bR = lerp(lerp(1.25, 0.05, e), 0.05, stand);
  }

  const hipY = -52, THIGH = 27, CALF = 27;
  const leg = (hx: number, a: number, b: number) => {
    const kx = hx + Math.sin(a) * THIGH, ky = hipY + Math.cos(a) * THIGH;
    const ca = a - b;
    const fx = kx + Math.sin(ca) * CALF, fy = ky + Math.cos(ca) * CALF;
    limb(ctx, hx, hipY, kx, ky, 11, p.skin);
    limb(ctx, kx, ky, fx, fy, 8, p.skin);
    // sock with a turned-over top
    const top = { x: lerp(fx, kx, 0.82), y: lerp(fy, ky, 0.82) };
    const rim = { x: lerp(fx, kx, 0.9), y: lerp(fy, ky, 0.9) };
    ctx.lineCap = "butt";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 11.4;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(rim.x, rim.y); ctx.stroke();
    ctx.strokeStyle = kit.socks;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.strokeStyle = kit.num;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(rim.x, rim.y); ctx.stroke();
    ctx.lineCap = "round";
    // boot
    ctx.fillStyle = OUTLINE;
    ctx.beginPath(); ctx.ellipse(fx, fy + 1, 9.7, 6.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.boots;
    ctx.beginPath(); ctx.ellipse(fx, fy + 1, 8.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillRect(fx - 8, fy + 4, 16, 2);
  };
  leg(-6, aL, bL);
  leg(6, aR, bR);

  // shorts: flat colour, thin trim on the sides
  box(ctx, -15, -64, 14, 22, kit.shorts);
  box(ctx, 1, -64, 14, 22, kit.shorts);
  box(ctx, -15, -64, 30, 8, kit.shorts);
  ctx.fillStyle = kit.shirt;
  ctx.fillRect(-15, -62, 2, 20);
  ctx.fillRect(13, -62, 2, 20);

  // everything above the shorts drops a little when the player slumps
  ctx.save();
  ctx.translate(0, 8 * mood.slump);
  ctx.scale(1 - 0.06 * mood.slump, 1); // shoulders narrow and drop

  // shirt: flat colour (stripes only where the kit has them), collar, number
  const shirt = () => {
    ctx.beginPath();
    ctx.moveTo(-16, -95); ctx.lineTo(16, -95); ctx.lineTo(14, -57); ctx.lineTo(-14, -57);
    ctx.closePath();
  };
  shirt();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = kit.shirt;
  ctx.fill();
  if (kit.stripe) {
    ctx.save();
    shirt();
    ctx.clip();
    ctx.fillStyle = kit.stripe;
    ctx.fillRect(-9, -96, 6, 40);
    ctx.fillRect(3, -96, 6, 40);
    ctx.restore();
  }
  if (kit.check) {
    ctx.save();
    shirt();
    ctx.clip();
    ctx.fillStyle = kit.check;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0) ctx.fillRect(-16 + c * 8, -96 + r * 8, 8, 8);
    ctx.restore();
  }
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-6, -96, 12, 4);
  ctx.font = "bold 20px system-ui";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.strokeText(String(p.n), 0, -68);
  ctx.fillStyle = kit.num;
  ctx.fillText(String(p.n), 0, -68);

  // arms: skin, short sleeve, hand. After a miss both hands go to the head (drawn after the head, so they sit in front of it)
  const overHead: (() => void)[] = [];
  for (const side of [-1, 1]) {
    const base = kick === null ? (side === -1 ? -aL : -aR) * 0.8 : side * 0.9;
    const hang = lerp(base, side * 0.12, mood.slump);
    const a = lerp(hang, side * (Math.PI - 0.45 + 0.4 * lift), celebrate);
    const arm = 27 * (1 + 0.35 * lift);
    const sx = side * 16;
    const sy = -91;
    const ex = sx + Math.sin(a) * arm + side * 4 * (1 - celebrate);
    const ey = sy + Math.cos(a) * arm;
    if (mood.hands > 0.001) {
      const k = mood.hands;
      const mx = lerp((sx + ex) / 2, side * 26, k), my = lerp((sy + ey) / 2, -101, k); // elbow out to the side
      const hx = lerp(ex, side * 8, k), hy = lerp(ey, -112, k); // hand on the head
      limb(ctx, sx, sy, mx, my, 7, p.skin);
      limb(ctx, sx, sy, lerp(sx, mx, SLEEVE + 0.2), lerp(sy, my, SLEEVE + 0.2), 10, kit.shirt);
      overHead.push(() => {
        limb(ctx, mx, my, hx, hy, 7, p.skin);
        ctx.fillStyle = p.skin;
        ctx.beginPath(); ctx.arc(hx, hy, 4.8, 0, Math.PI * 2); ctx.fill();
      });
    } else {
      limb(ctx, sx, sy, ex, ey, 7, p.skin);
      ctx.fillStyle = p.skin;
      ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, Math.PI * 2); ctx.fill();
      limb(ctx, sx, sy, lerp(sx, ex, SLEEVE), lerp(sy, ey, SLEEVE), 10, kit.shirt);
    }
  }

  // neck and head, seen from behind (no ears); the head dips when the player slumps
  ctx.translate(0, 3.5 * mood.slump);
  box(ctx, -4, -101, 8, 9, p.skin);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  // Soft hair shading: the colour fades out towards the skin (used for the fade and the buzz cut)
  const shaded = (stops: [number, string][]) => {
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.clip();
    const grad = ctx.createLinearGradient(0, -118, 0, -94);
    for (const [at, a] of stops) grad.addColorStop(at, p.hair + a);
    ctx.fillStyle = grad;
    ctx.fillRect(-12, -118, 24, 26);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.stroke();
  };
  if (p.style === "afro") {
    // bumpy outline: a ring of curls around a solid core
    ctx.fillStyle = p.hair;
    const curls: [number, number][] = [];
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 9) curls.push([Math.cos(a) * 12.5, -109 + Math.sin(a) * 12]);
    ctx.beginPath();
    for (const [cx, cy] of curls) { ctx.moveTo(cx + 4.6, cy); ctx.arc(cx, cy, 4.6, 0, Math.PI * 2); }
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -109, 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (const [cx, cy] of curls) { ctx.moveTo(cx + 4.6, cy); ctx.arc(cx, cy, 4.6, 0, Math.PI * 2); }
    ctx.fill();
  } else if (p.style === "long") {
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.moveTo(-10, -106); ctx.lineTo(-9, -86); ctx.quadraticCurveTo(0, -81, 9, -86); ctx.lineTo(10, -106);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill();
    // strand lines
    ctx.strokeStyle = "rgba(0,0,0,.28)";
    ctx.lineWidth = 1;
    for (const k of [-6, -2, 2, 6]) { ctx.beginPath(); ctx.moveTo(k, -114); ctx.quadraticCurveTo(k * 1.3, -98, k * 1.1, -84); ctx.stroke(); }
  } else if (p.style === "bald") {
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (p.style === "buzz") {
    shaded([[0, "dd"], [0.6, "99"], [1, "22"]]); // stubble fading to skin at the neck
  } else {
    shaded([[0, "ff"], [0.5, "ff"], [0.78, "99"], [1, "00"]]); // "short" is now the skin fade
  }
  for (const fn of overHead) fn();
  ctx.restore(); // upper body
  ctx.restore();
}
