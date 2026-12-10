import type { DiffId, Dive, Mode, Point } from "./types";

/* ---------- difficulty ---------- */

export const DIFFS: Record<DiffId, { read: number; reach: number; period: number; cpuMin: number; cpuRange: number }> = {
  easy: { read: 0.08, reach: 0.88, period: 1100, cpuMin: 0.4, cpuRange: 0.55 },
  normal: { read: 0.2, reach: 1, period: 780, cpuMin: 0.55, cpuRange: 0.4 },
  hard: { read: 0.38, reach: 1.12, period: 600, cpuMin: 0.68, cpuRange: 0.22 },
};

// Round names are translated: see roundName() in i18n
export const ROUND_COUNT = 4;

export const TIP_COUNT = 6; // the tips themselves are translated: "tip.<n>"

// Names and descriptions are translated: see "mode.<id>.name" in i18n
export const MODES: { id: Mode; icon: string }[] = [
  { id: "vs", icon: "goal" },
  { id: "survival", icon: "flame" },
  { id: "worldcup", icon: "trophy" },
  { id: "online", icon: "users" },
  { id: "local", icon: "swap" },
  { id: "shots", icon: "target" },
];

export const DEG = Math.PI / 180;
// Each opponent keeper has a style, chosen at random for every shootout
export const KEEPERS = [
  { readMul: 0.45, reachMul: 1.08 }, // 0: The Gambler, dives early and rarely reads you
  { readMul: 1.7, reachMul: 0.95 },  // 1: The Reader, studies where you aim
  { readMul: 1, reachMul: 1.15 },    // 2: The Wall, big reach, average instincts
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
