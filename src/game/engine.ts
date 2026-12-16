import { DIVES } from "./config";
import { DIVE_DELAY, DIVE_MS } from "./constants";
import { live } from "./live";
import { clamp, ease, lerp } from "./math";
import type { Dive, Game, Mode, Point, Team } from "./types";

export const versus = (m: Mode): m is "vs" | "worldcup" | "online" | "local" => m === "vs" || m === "worldcup" || m === "online" || m === "local";

export const nearestDive = (p: Point) =>
  DIVES.reduce((best, d) => (Math.hypot(d.x - p.x, d.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? d : best));

export function newGame(mode: Mode, cpuTeam: Team): Game {
  return {
    mode, phase: "aim", t0: 0, turn: "you",
    hover: { x: 400, y: 150 }, locked: { x: 400, y: 150 }, target: { x: 400, y: 150 },
    dive: DIVES[2], outcome: "goal", power: 0.8, curve: 0, shotCurve: 0, flightMs: 700, chip: false, panenka: false,
    you: 0, cpu: 0, yourHist: [], cpuHist: [], cheerT: -1e9, cheerPower: 0, cpuTeam, takerIdx: 0, myKit: null, gk: null, perfect: 0, corners: 0,
  };
}

// keeper progress (0..1) after `ms` since the kick
export const diveProgress = (ms: number) => ease(clamp((ms - DIVE_DELAY) / DIVE_MS));

export function keeperPose(d: Dive, dp: number) {
  return {
    x: lerp(400, d.x, dp),
    y: lerp(195, d.y, dp) - Math.sin(Math.PI * dp) * (d.wide ? 14 : 26),
    rot: d.rot * dp,
    raise: dp,
    kind: d.kind,
  };
}

export const powerAt = (now: number, t0: number) => {
  const x = ((now - t0) / live.powerPeriod) % 2;
  return x < 1 ? x : 2 - x;
};
