import type { DiffId, Dive, Mode, Point } from "./types";

/* ---------- difficulty ---------- */

export const DIFFS: Record<DiffId, { name: string; desc: string; read: number; reach: number; period: number; cpuMin: number; cpuRange: number }> = {
  easy: { name: "Easy", desc: "Slow meter, sleepy keeper", read: 0.08, reach: 0.88, period: 1100, cpuMin: 0.4, cpuRange: 0.55 },
  normal: { name: "Normal", desc: "A fair fight", read: 0.2, reach: 1, period: 880, cpuMin: 0.55, cpuRange: 0.4 },
  hard: { name: "Hard", desc: "Fast meter, sharp keeper", read: 0.38, reach: 1.12, period: 700, cpuMin: 0.68, cpuRange: 0.22 },
};

export const ROUNDS = ["Round of 16", "Quarter-final", "Semi-final", "Final"];

export const TIPS = [
  "Aim for the corners, but the keeper watches them. Too much power sends it over the bar.",
  "Stop the meter in the green zone: that is where power and accuracy meet.",
  "Try a swerve: the keeper reads straight shots more easily.",
  "Mix it up. Keepers on harder levels learn where you like to shoot.",
  "Low and wide beats high and central almost every time.",
  "Keep calm on the last kick: the green zone is the same size as the first.",
];

export const MODES: { id: Mode; name: string; desc: string; icon: string }[] = [
  { id: "vs", name: "vs Computer", desc: "Take turns: you shoot, then you keep", icon: "goal" },
  { id: "survival", name: "Survival", desc: "Keep scoring until you miss", icon: "flame" },
  { id: "worldcup", name: "World Cup", desc: "Win four shootouts to lift the trophy", icon: "trophy" },
  { id: "online", name: "Play a Friend", desc: "Online, one phone each", icon: "users" },
  { id: "local", name: "Pass the Phone", desc: "Two players, one phone, no internet", icon: "swap" },
  { id: "shots", name: "Practice", desc: "Five penalties, no pressure", icon: "target" },
];

export const DEG = Math.PI / 180;
// Each opponent keeper has a style, chosen at random for every shootout
export const KEEPERS = [
  { name: "The Gambler", note: "dives early and rarely reads you", readMul: 0.45, reachMul: 1.08 },
  { name: "The Reader", note: "studies where you aim", readMul: 1.7, reachMul: 0.95 },
  { name: "The Wall", note: "big reach, average instincts", readMul: 1, reachMul: 1.15 },
];

// Where the keeper's body centre ends up for each dive option
export const DIVES: Dive[] = [
  { x: 290, y: 218, rot: -80 * DEG, wide: true, kind: "low" },  // left low
  { x: 285, y: 162, rot: -62 * DEG, wide: true, kind: "high" },  // left high
  { x: 400, y: 195, rot: 0, wide: false, kind: "stay" },       // stay
  { x: 400, y: 148, rot: 0, wide: false, kind: "jump" },       // jump
  { x: 510, y: 218, rot: 80 * DEG, wide: true, kind: "low" },   // right low
  { x: 515, y: 162, rot: 62 * DEG, wide: true, kind: "high" },   // right high
];

// Where the computer likes to shoot
export const CPU_AIMS: Point[] = [
  { x: 255, y: 215 }, { x: 255, y: 135 }, { x: 400, y: 125 },
  { x: 400, y: 215 }, { x: 545, y: 215 }, { x: 545, y: 135 },
];
