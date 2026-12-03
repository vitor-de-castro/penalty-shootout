import { cleanCode, hostRoom, joinRoom, newCode, type Msg, type Room } from "./online";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./App.css";

const W = 800;
const H = 500;
const TOTAL_SHOTS = 5;
const GOAL = { x: 200, y: 90, w: 400, h: 150 };
const SPOT = { x: 400, y: 410 };

const RUNUP_MS = 600;
const KICK_MS = 160;
const RESULT_MS = 1500;
const DIVE_DELAY = 120;
const DIVE_MS = 520;
const POWER_PERIOD = 880; // ms for the meter to go 0 -> 1 (normal difficulty)
let powerPeriod = POWER_PERIOD;
const SAVE_MS = 3000; // time you get to pick a dive when you are the keeper
const SLEEVE = 0.55; // 1 = long sleeves

type Mode = "shots" | "survival" | "vs" | "worldcup" | "online" | "local";
type DiffId = "easy" | "normal" | "hard";
interface InstallEvent extends Event { prompt: () => Promise<void> }
type Phase = "aim" | "power" | "save" | "wait" | "runup" | "flight" | "result" | "done";
type Outcome = "goal" | "saved" | "missed" | "post" | "bar";
type Point = { x: number; y: number };

interface Team { squad: Player[]; name: string; shirt: string; shorts: string; socks: string; num: string; keeper: string; stripe?: string; check?: string }
type DiveKind = "low" | "high" | "jump" | "stay";
interface Dive { x: number; y: number; rot: number; wide: boolean; kind: DiveKind }
interface Player { n: number; skin: string; hair: string; style: "short" | "long" | "afro" | "buzz" | "bald"; boots: string; h: number }
interface Particle { x: number; y: number; vx: number; vy: number; rot: number; vr: number; c: string; life: number }
interface Score { s: number; t: string; d: string }
interface Scores { shots: Score[]; survival: Score[]; vs: { w: number; l: number }; cup: { t: number; r: number } }
interface Hud { you: number; cpu: number; yourHist: Outcome[]; cpuHist: Outcome[] }
interface Banner { text: string; tone: "good" | "bad" | "neutral" }
interface Finish { title: string; detail: string; newBest: boolean; next?: string; trophy?: boolean }

interface Game {
  mode: Mode;
  phase: Phase;
  t0: number;
  turn: "you" | "cpu";
  hover: Point;
  locked: Point;
  target: Point;
  dive: Dive;
  outcome: Outcome;
  power: number;
  curve: -1 | 0 | 1;      // what the player picked with the buttons
  shotCurve: -1 | 0 | 1;  // the curve of the shot being taken (player or computer)
  flightMs: number;
  you: number;
  cpu: number;
  yourHist: Outcome[];
  cpuHist: Outcome[];
  cheerT: number;
  cheerPower: number;
  cpuTeam: Team;
  takerIdx: number; // which of PLAYERS is taking the current kick
}

// Takers come off the bench in this order: #10 first, then 7, 9, 8, 11, 6...
// Second group (from the 7th kick): defenders and midfielders, and last of all the goalkeeper, #1
const NUMBERS = [10, 7, 9, 8, 11, 6, 17, 14, 20, 18, 5, 1];
const GK_IDX = 11;
const SK = { fair: "#ffdbac", light: "#f1c27d", tan: "#e0ac69", olive: "#d09a62", asian: "#f0cfa0", arab: "#c9915c", latino: "#b9803f", brown: "#8d5524", dark: "#6b4220" };
const HAIR = { black: "#14100c", dark: "#2b1b12", brown: "#4a2c17", chestnut: "#7c3f1d", blond: "#d6a84f", ginger: "#b5532a" };
type Look = [string, string, Player["style"], string, number]; // skin, hair, style, boots, height
const BOOTS = ["#111827", "#f97316", "#e5e7eb", "#2563eb", "#22c55e", "#facc15"];
const isDark = (skin: string) => skin === SK.dark || skin === SK.brown;
// the second group of takers looks different from the first, but fits the same team
function variant(l: Look, i: number, allowDark: boolean): Look {
  let [skin, , style, , h] = l;
  if (!allowDark && isDark(skin)) { skin = SK.light; if (style === "afro") style = "short"; }
  const dark = isDark(skin);
  const pale = skin === SK.fair || skin === SK.light;
  const hairs = dark ? [HAIR.black] : pale ? [HAIR.blond, HAIR.brown, HAIR.chestnut, HAIR.ginger, HAIR.dark] : [HAIR.black, HAIR.dark];
  const styles: Player["style"][] = dark ? ["short", "buzz", "bald"] : ["short", "buzz", "long", "short", "bald"];
  return [skin, hairs[(i + 1) % hairs.length], styles[(i + 2) % styles.length], BOOTS[(i + 3) % BOOTS.length], h + ((i % 3) - 1) * 0.03];
}
const squad = (looks: Look[]): Player[] => {
  const allowDark = looks.filter((l) => isDark(l[0])).length >= 2; // only Brazil and France have more than one
  const first = looks.map(([skin, hair, style, boots, h], i): Player => ({ n: NUMBERS[i], skin, hair, style, boots, h }));
  const second = looks.slice(0, 5).map((_, i): Player => {
    const [skin, hair, style, boots, h] = variant(looks[(i + 3) % 6], i, allowDark);
    return { n: NUMBERS[6 + i], skin, hair, style, boots, h };
  });
  const [skin, hair, style, boots, h] = looks[4]; // the goalkeeper
  return [...first, ...second, { n: NUMBERS[GK_IDX], skin, hair, style, boots, h }];
};

// Each national team gets a squad that fits it
const SQUADS: Record<string, Player[]> = {
  Brazil: squad([
    [SK.tan, HAIR.black, "short", "#111827", 1.15], [SK.dark, HAIR.black, "buzz", "#f97316", 1.17],
    [SK.light, HAIR.chestnut, "short", "#e5e7eb", 1.2], [SK.brown, HAIR.black, "afro", "#2563eb", 1.13],
    [SK.tan, HAIR.dark, "buzz", "#111827", 1.15], [SK.dark, HAIR.black, "bald", "#22c55e", 1.18],
  ]),
  Argentina: squad([
    [SK.olive, HAIR.black, "short", "#111827", 1.15], [SK.light, HAIR.brown, "long", "#f97316", 1.17],
    [SK.fair, HAIR.chestnut, "short", "#e5e7eb", 1.2], [SK.tan, HAIR.black, "buzz", "#2563eb", 1.13],
    [SK.light, HAIR.dark, "short", "#111827", 1.15], [SK.olive, HAIR.black, "bald", "#22c55e", 1.18],
  ]),
  France: squad([
    [SK.light, HAIR.brown, "short", "#111827", 1.15], [SK.dark, HAIR.black, "buzz", "#f97316", 1.17],
    [SK.tan, HAIR.dark, "short", "#e5e7eb", 1.2], [SK.brown, HAIR.black, "bald", "#2563eb", 1.13],
    [SK.fair, HAIR.chestnut, "short", "#111827", 1.15], [SK.light, HAIR.dark, "short", "#22c55e", 1.18],
  ]),
  England: squad([
    [SK.fair, HAIR.blond, "short", "#111827", 1.15], [SK.light, HAIR.dark, "buzz", "#f97316", 1.17],
    [SK.light, HAIR.brown, "short", "#e5e7eb", 1.2], [SK.brown, HAIR.black, "buzz", "#2563eb", 1.13],
    [SK.fair, HAIR.ginger, "short", "#111827", 1.15], [SK.light, HAIR.black, "bald", "#22c55e", 1.18],
  ]),
  Germany: squad([
    [SK.fair, HAIR.blond, "short", "#111827", 1.15], [SK.tan, HAIR.black, "short", "#f97316", 1.17],
    [SK.light, HAIR.brown, "buzz", "#e5e7eb", 1.2], [SK.fair, HAIR.dark, "short", "#2563eb", 1.13],
    [SK.fair, HAIR.chestnut, "long", "#111827", 1.15], [SK.light, HAIR.dark, "bald", "#22c55e", 1.18],
  ]),
  Netherlands: squad([
    [SK.fair, HAIR.blond, "short", "#111827", 1.15], [SK.light, HAIR.dark, "buzz", "#f97316", 1.17],
    [SK.light, HAIR.brown, "short", "#e5e7eb", 1.2], [SK.dark, HAIR.black, "short", "#2563eb", 1.13],
    [SK.fair, HAIR.chestnut, "short", "#111827", 1.15], [SK.light, HAIR.black, "short", "#22c55e", 1.18],
  ]),
  Portugal: squad([
    [SK.tan, HAIR.black, "short", "#111827", 1.15], [SK.tan, HAIR.black, "buzz", "#f97316", 1.17],
    [SK.light, HAIR.dark, "short", "#e5e7eb", 1.2], [SK.olive, HAIR.brown, "long", "#2563eb", 1.13],
    [SK.tan, HAIR.black, "buzz", "#111827", 1.15], [SK.light, HAIR.brown, "bald", "#22c55e", 1.18],
  ]),
  Italy: squad([
    [SK.olive, HAIR.black, "short", "#111827", 1.15], [SK.light, HAIR.dark, "short", "#f97316", 1.17],
    [SK.fair, HAIR.brown, "long", "#e5e7eb", 1.2], [SK.olive, HAIR.black, "buzz", "#2563eb", 1.13],
    [SK.light, HAIR.chestnut, "short", "#111827", 1.15], [SK.fair, HAIR.dark, "bald", "#22c55e", 1.18],
  ]),
  Japan: squad([
    [SK.asian, HAIR.black, "short", "#111827", 1.1], [SK.asian, HAIR.black, "buzz", "#f97316", 1.12],
    [SK.asian, HAIR.dark, "short", "#e5e7eb", 1.14], [SK.asian, HAIR.black, "long", "#2563eb", 1.09],
    [SK.asian, HAIR.black, "short", "#111827", 1.1], [SK.asian, HAIR.dark, "buzz", "#22c55e", 1.12],
  ]),
  Morocco: squad([
    [SK.arab, HAIR.black, "short", "#111827", 1.15], [SK.arab, HAIR.black, "buzz", "#f97316", 1.17],
    [SK.arab, HAIR.dark, "short", "#e5e7eb", 1.2], [SK.arab, HAIR.black, "short", "#2563eb", 1.13],
    [SK.arab, HAIR.black, "buzz", "#111827", 1.15], [SK.arab, HAIR.dark, "bald", "#22c55e", 1.18],
  ]),
  Mexico: squad([
    [SK.latino, HAIR.black, "short", "#111827", 1.12], [SK.latino, HAIR.dark, "buzz", "#f97316", 1.14],
    [SK.latino, HAIR.black, "long", "#e5e7eb", 1.17], [SK.latino, HAIR.black, "short", "#2563eb", 1.1],
    [SK.latino, HAIR.dark, "short", "#111827", 1.12], [SK.latino, HAIR.black, "buzz", "#22c55e", 1.15],
  ]),
  Senegal: squad([
    [SK.dark, HAIR.black, "buzz", "#111827", 1.16], [SK.brown, HAIR.black, "short", "#f97316", 1.18],
    [SK.dark, HAIR.black, "short", "#e5e7eb", 1.2], [SK.dark, HAIR.black, "afro", "#2563eb", 1.14],
    [SK.brown, HAIR.black, "bald", "#111827", 1.16], [SK.dark, HAIR.black, "buzz", "#22c55e", 1.19],
  ]),
  Uruguay: squad([
    [SK.olive, HAIR.black, "short", "#111827", 1.15], [SK.light, HAIR.brown, "short", "#f97316", 1.17],
    [SK.tan, HAIR.dark, "buzz", "#e5e7eb", 1.2], [SK.fair, HAIR.chestnut, "short", "#2563eb", 1.13],
    [SK.olive, HAIR.black, "long", "#111827", 1.15], [SK.light, HAIR.dark, "short", "#22c55e", 1.18],
  ]),
  Croatia: squad([
    [SK.fair, HAIR.brown, "short", "#111827", 1.18], [SK.light, HAIR.blond, "short", "#f97316", 1.2],
    [SK.fair, HAIR.chestnut, "buzz", "#e5e7eb", 1.22], [SK.light, HAIR.dark, "short", "#2563eb", 1.16],
    [SK.fair, HAIR.blond, "long", "#111827", 1.18], [SK.light, HAIR.brown, "buzz", "#22c55e", 1.21],
  ]),
  Colombia: squad([
    [SK.latino, HAIR.black, "short", "#111827", 1.12], [SK.latino, HAIR.dark, "long", "#f97316", 1.14],
    [SK.tan, HAIR.black, "buzz", "#e5e7eb", 1.17], [SK.latino, HAIR.black, "short", "#2563eb", 1.1],
    [SK.tan, HAIR.dark, "short", "#111827", 1.12], [SK.latino, HAIR.black, "buzz", "#22c55e", 1.15],
  ]),
  Spain: squad([
    [SK.olive, HAIR.black, "short", "#111827", 1.15], [SK.light, HAIR.brown, "short", "#f97316", 1.17],
    [SK.olive, HAIR.black, "buzz", "#e5e7eb", 1.2], [SK.tan, HAIR.dark, "long", "#2563eb", 1.13],
    [SK.fair, HAIR.chestnut, "short", "#111827", 1.15], [SK.olive, HAIR.black, "buzz", "#22c55e", 1.18],
  ]),
};

// Plain colour kits (no club crests)
const TEAMS_RAW: Team[] = [
  { name: "Brazil", squad: SQUADS.Brazil, shirt: "#facc15", shorts: "#1d4ed8", socks: "#f8fafc", num: "#166534", keeper: "#f97316" },
  { name: "France", squad: SQUADS.France, shirt: "#1e3a8a", shorts: "#f8fafc", socks: "#dc2626", num: "#f8fafc", keeper: "#f97316" },
  { name: "Argentina", squad: SQUADS.Argentina, shirt: "#7dd3fc", stripe: "#f8fafc", shorts: "#111827", socks: "#f8fafc", num: "#1e3a8a", keeper: "#f97316" },
  { name: "Portugal", squad: SQUADS.Portugal, shirt: "#b91c1c", shorts: "#166534", socks: "#b91c1c", num: "#fde047", keeper: "#f97316" },
  { name: "England", squad: SQUADS.England, shirt: "#f8fafc", shorts: "#1e3a8a", socks: "#f8fafc", num: "#1e3a8a", keeper: "#f97316" },
  { name: "Germany", squad: SQUADS.Germany, shirt: "#f1f5f9", shorts: "#111827", socks: "#111827", num: "#111827", keeper: "#f97316" },
  { name: "Netherlands", squad: SQUADS.Netherlands, shirt: "#f97316", shorts: "#f97316", socks: "#f97316", num: "#ffffff", keeper: "#7c3aed" },
  { name: "Spain", squad: SQUADS.Spain, shirt: "#dc2626", shorts: "#1e3a8a", socks: "#1e3a8a", num: "#fde047", keeper: "#f97316" },
  { name: "Italy", squad: SQUADS.Italy, shirt: "#2563eb", shorts: "#f8fafc", socks: "#2563eb", num: "#f8fafc", keeper: "#f97316" },
  { name: "Japan", squad: SQUADS.Japan, shirt: "#172554", shorts: "#172554", socks: "#172554", num: "#f8fafc", keeper: "#f97316" },
  { name: "Morocco", squad: SQUADS.Morocco, shirt: "#c1272d", shorts: "#14532d", socks: "#c1272d", num: "#f8fafc", keeper: "#f97316" },
  { name: "Mexico", squad: SQUADS.Mexico, shirt: "#15803d", shorts: "#f8fafc", socks: "#dc2626", num: "#f8fafc", keeper: "#f97316" },
  { name: "Senegal", squad: SQUADS.Senegal, shirt: "#f8fafc", shorts: "#15803d", socks: "#15803d", num: "#15803d", keeper: "#f97316" },
  { name: "Uruguay", squad: SQUADS.Uruguay, shirt: "#60b5e8", shorts: "#111827", socks: "#111827", num: "#111827", keeper: "#f97316" },
  { name: "Croatia", squad: SQUADS.Croatia, shirt: "#f8fafc", check: "#dc2626", shorts: "#f8fafc", socks: "#1e3a8a", num: "#1e3a8a", keeper: "#f97316" },
  { name: "Colombia", squad: SQUADS.Colombia, shirt: "#facc15", shorts: "#1e3a8a", socks: "#dc2626", num: "#1d4ed8", keeper: "#f97316" },
];

// World Cup titles (Spain won its second in 2026). Teams are listed from most titles to fewest,
// so the first one, Brazil, is the default pick.
const WC_TITLES: Record<string, number> = { Brazil: 5, Germany: 4, Italy: 4, Argentina: 3, France: 2, Spain: 2, Uruguay: 2, England: 1 };
const TEAMS: Team[] = [...TEAMS_RAW].sort((a, b) => (WC_TITLES[b.name] ?? 0) - (WC_TITLES[a.name] ?? 0));

/* ---------- kits that never clash ---------- */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colourDist = (a: string, b: string) => {
  const p = rgb(a), q = rgb(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
const KEEPER_COLOURS = ["#f97316", "#7c3aed", "#ec4899", "#eab308", "#06b6d4", "#111827"];

// The keeper wears the first colour that is clearly different from the shooter's kit
const keeperMemo = new Map<string, string>();
function keeperKit(def: Team, att: Team): string {
  const key = `${def.name}|${att.name}|${att.shirt}`;
  const hit = keeperMemo.get(key);
  if (hit) return hit;
  const score = (c: string) => Math.min(colourDist(c, att.shirt), colourDist(c, att.stripe ?? att.check ?? att.shirt), colourDist(c, att.shorts) + 40);
  const options = [def.keeper, ...KEEPER_COLOURS];
  const best = options.find((c) => score(c) >= 115) ?? options.reduce((a, b) => (score(b) > score(a) ? b : a));
  keeperMemo.set(key, best);
  return best;
}

// If two outfield shirts look alike, the computer team plays in an away kit
function awayKit(t: Team, vs: Team): Team {
  if (colourDist(t.shirt, vs.shirt) >= 105) return t;
  const away: Team[] = [
    { ...t, stripe: undefined, check: undefined, shirt: "#f8fafc", shorts: t.shirt, socks: t.shirt, num: "#111827" },
    { ...t, stripe: undefined, check: undefined, shirt: "#111827", shorts: "#f8fafc", socks: "#111827", num: "#f8fafc" },
  ];
  return away.find((a) => colourDist(a.shirt, vs.shirt) >= 130) ?? away[1];
}

/* ---------- difficulty ---------- */

const DIFFS: Record<DiffId, { name: string; desc: string; read: number; reach: number; period: number; cpuMin: number; cpuRange: number }> = {
  easy: { name: "Easy", desc: "Slow meter, sleepy keeper", read: 0.08, reach: 0.88, period: 1100, cpuMin: 0.4, cpuRange: 0.55 },
  normal: { name: "Normal", desc: "A fair fight", read: 0.2, reach: 1, period: 880, cpuMin: 0.55, cpuRange: 0.4 },
  hard: { name: "Hard", desc: "Fast meter, sharp keeper", read: 0.38, reach: 1.12, period: 700, cpuMin: 0.68, cpuRange: 0.22 },
};
let cfg = DIFFS.normal;
const ROUNDS = ["Round of 16", "Quarter-final", "Semi-final", "Final"];
const versus = (m: Mode): m is "vs" | "worldcup" | "online" | "local" => m === "vs" || m === "worldcup" || m === "online" || m === "local";
const shuffle = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

let vibOn = true;
const buzz = (p: number | number[]): boolean => {
  if (!vibOn) return false;
  // Android Chrome ignores very short pulses, so patterns above are 60 ms or longer
  try { return navigator.vibrate?.(p) ?? false; } catch { return false; }
};

const TIPS = [
  "Aim for the corners, but the keeper watches them. Too much power sends it over the bar.",
  "Stop the meter in the green zone: that is where power and accuracy meet.",
  "Try a swerve: the keeper reads straight shots more easily.",
  "Mix it up. Keepers on harder levels learn where you like to shoot.",
  "Low and wide beats high and central almost every time.",
  "Keep calm on the last kick: the green zone is the same size as the first.",
];

const MODES: { id: Mode; name: string; desc: string; icon: string }[] = [
  { id: "vs", name: "vs Computer", desc: "Take turns: you shoot, then you keep", icon: "goal" },
  { id: "survival", name: "Survival", desc: "Keep scoring until you miss", icon: "flame" },
  { id: "worldcup", name: "World Cup", desc: "Win four shootouts to lift the trophy", icon: "trophy" },
  { id: "online", name: "Play a Friend", desc: "Online, one phone each", icon: "users" },
  { id: "local", name: "Pass the Phone", desc: "Two players, one phone, no internet", icon: "swap" },
  { id: "shots", name: "Practice", desc: "Five penalties, no pressure", icon: "target" },
];

const DEG = Math.PI / 180;
// Each opponent keeper has a style, chosen at random for every shootout
const KEEPERS = [
  { name: "The Gambler", note: "dives early and rarely reads you", readMul: 0.45, reachMul: 1.08 },
  { name: "The Reader", note: "studies where you aim", readMul: 1.7, reachMul: 0.95 },
  { name: "The Wall", note: "big reach, average instincts", readMul: 1, reachMul: 1.15 },
];
let keeperStyle = KEEPERS[2];

// Where the keeper's body centre ends up for each dive option
const DIVES: Dive[] = [
  { x: 290, y: 218, rot: -80 * DEG, wide: true, kind: "low" },  // left low
  { x: 285, y: 162, rot: -62 * DEG, wide: true, kind: "high" },  // left high
  { x: 400, y: 195, rot: 0, wide: false, kind: "stay" },       // stay
  { x: 400, y: 148, rot: 0, wide: false, kind: "jump" },       // jump
  { x: 510, y: 218, rot: 80 * DEG, wide: true, kind: "low" },   // right low
  { x: 515, y: 162, rot: 62 * DEG, wide: true, kind: "high" },   // right high
];

// Where the computer likes to shoot
const CPU_AIMS: Point[] = [
  { x: 255, y: 215 }, { x: 255, y: 135 }, { x: 400, y: 125 },
  { x: 400, y: 215 }, { x: 545, y: 215 }, { x: 545, y: 135 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const nearestDive = (p: Point) =>
  DIVES.reduce((best, d) => (Math.hypot(d.x - p.x, d.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? d : best));

function newGame(mode: Mode, cpuTeam: Team): Game {
  return {
    mode, phase: "aim", t0: 0, turn: "you",
    hover: { x: 400, y: 150 }, locked: { x: 400, y: 150 }, target: { x: 400, y: 150 },
    dive: DIVES[2], outcome: "goal", power: 0.8, curve: 0, shotCurve: 0, flightMs: 700,
    you: 0, cpu: 0, yourHist: [], cpuHist: [], cheerT: -1e9, cheerPower: 0, cpuTeam, takerIdx: 0,
  };
}

// keeper progress (0..1) after `ms` since the kick
const diveProgress = (ms: number) => ease(clamp((ms - DIVE_DELAY) / DIVE_MS));

function keeperPose(d: Dive, dp: number) {
  return {
    x: lerp(400, d.x, dp),
    y: lerp(195, d.y, dp) - Math.sin(Math.PI * dp) * (d.wide ? 14 : 26),
    rot: d.rot * dp,
    raise: dp,
    kind: d.kind,
  };
}

const powerAt = (now: number, t0: number) => {
  const x = ((now - t0) / powerPeriod) % 2;
  return x < 1 ? x : 2 - x;
};

/* ---------- storage ---------- */

function load(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function store(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
function loadScores(): Scores {
  const list = (key: string): Score[] => {
    try {
      const v = JSON.parse(load(key) ?? "[]");
      return Array.isArray(v) ? (v as Score[]) : [];
    } catch { return []; }
  };
  let vs = { w: 0, l: 0 };
  try {
    const v = JSON.parse(load("ps-vs") ?? "null");
    if (v && typeof v.w === "number" && typeof v.l === "number") vs = v;
  } catch { /* ignore */ }
  let cup = { t: 0, r: -1 };
  try {
    const v = JSON.parse(load("ps-cup") ?? "null");
    if (v && typeof v.t === "number" && typeof v.r === "number") cup = v;
  } catch { /* ignore */ }
  return { shots: list("ps-hs-shots"), survival: list("ps-hs-survival"), vs, cup };
}

/* ---------- sound (synthesised, no files) ---------- */

let actx: AudioContext | null = null;
let muted = false;
let ambient: GainNode | null = null;

function ac(): AudioContext | null {
  if (!actx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    actx = new Ctor();
  }
  if (actx.state === "suspended") void actx.resume();
  return actx;
}

function noiseBuffer(c: AudioContext, dur: number) {
  const buffer = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, attack = 0.01, delay = 0) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(gain).connect(c.destination);
  src.start(t);
}

// Soft crowd murmur that runs under the game
function applyAmbient(on = true) {
  const c = ac();
  if (!c) return;
  if (!ambient) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 3);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 520;
    f.Q.value = 0.5;
    ambient = c.createGain();
    ambient.gain.value = 0;
    src.connect(f).connect(ambient).connect(c.destination);
    src.start();
  }
  ambient.gain.setTargetAtTime(muted || !on ? 0 : 0.04, c.currentTime, 0.2);
}

// A stadium roar made only of crowd-like noise (no synth tones): voices gliding
// upward, a low rumble, scattered shouts and applause
function roar(strength: number) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime;
  const dur = 1.0 + strength * 1.4;
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.exponentialRampToValueAtTime(0.55 * strength, t + 0.14);
  master.gain.setValueAtTime(0.55 * strength, t + dur * 0.45);
  master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  master.connect(c.destination);

  const layer = (from: number, to: number, q: number, vol: number) => {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
    bp.Q.value = q;
    const wobble = c.createGain();
    const curve = new Float32Array(60);
    for (let i = 0; i < curve.length; i++) curve[i] = (0.55 + Math.random() * 0.45) * vol;
    wobble.gain.setValueCurveAtTime(curve, t, dur);
    src.connect(bp).connect(wobble).connect(master);
    src.start(t);
  };
  layer(500, 780, 3, 0.55);   // "aaah"
  layer(1000, 1500, 3, 0.4);
  layer(1900, 2600, 2, 0.2);  // brightness

  // low rumble of stamping feet
  const rumble = c.createBufferSource();
  rumble.buffer = noiseBuffer(c, dur);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 170;
  const rg = c.createGain();
  rg.gain.value = 0.5;
  rumble.connect(lp).connect(rg).connect(master);
  rumble.start(t);

  // individual shouts
  for (let i = 0; i < 6; i++) noise(0.2 + Math.random() * 0.15, 0.16 * strength, "bandpass", 700 + Math.random() * 900, 0.03, Math.random() * dur * 0.6);
  // applause
  const claps = Math.round(26 * strength);
  for (let i = 0; i < claps; i++) noise(0.035, 0.09 * strength, "highpass", 1800, 0.002, 0.4 + Math.random() * dur);
}

const sfx = {
  // Referee's pea whistle: ~2.9 kHz with the fast trill of the pea and some breath
  whistle() {
    const c = ac();
    if (!c || muted) return;
    const t = c.currentTime;
    const dur = 0.55;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
    out.gain.setValueAtTime(0.2, t + dur - 0.1);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const trill = c.createGain();
    trill.gain.value = 0.7;
    const lfo = c.createOscillator();
    lfo.frequency.value = 38;
    const lfoDepth = c.createGain();
    lfoDepth.gain.value = 0.3;
    lfo.connect(lfoDepth).connect(trill.gain);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 3000;
    bp.Q.value = 5;
    for (const f of [2880, 2915]) {
      const osc = c.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(2600, t);
      osc.frequency.linearRampToValueAtTime(f, t + 0.06);
      osc.frequency.linearRampToValueAtTime(f * 0.985, t + dur);
      osc.connect(bp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
    bp.connect(trill).connect(out).connect(c.destination);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    noise(dur, 0.05, "bandpass", 3300, 0.03);
  },
  kick() { noise(0.09, 0.5, "lowpass", 500); tone(160, 0.14, "sine", 0.5, 45); },
  net() { noise(0.35, 0.12, "bandpass", 1800, 0.01); tone(95, 0.14, "sine", 0.4, 55); },
  slap() { noise(0.07, 0.4, "bandpass", 1500); },
  bar() { tone(520, 0.6, "sine", 0.3, 420); tone(1040, 0.35, "triangle", 0.12); noise(0.06, 0.35, "bandpass", 1800); },
  post() { tone(1300, 0.5, "sine", 0.25, 1100); tone(2600, 0.3, "sine", 0.1); noise(0.05, 0.3, "bandpass", 3000); },
  // Disappointment: a deep, heavy groan from the crowd over a low falling drone and a thud
  sad() {
    const c = ac();
    if (!c || muted) return;
    const t = c.currentTime;
    const dur = 2.3;
    // the crowd's groan, low and long
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(110, t + dur);
    bp.Q.value = 2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.2);
    g.gain.setValueAtTime(0.7, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
    // a dark drone sinking underneath it (one note, not a tune)
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(116, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(41, t + dur);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(440, t);
    lp.frequency.exponentialRampToValueAtTime(100, t + dur);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.3, t + 0.15);
    og.gain.setValueAtTime(0.3, t + dur * 0.4);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp).connect(og).connect(c.destination);
    osc.start(t + 0.05);
    osc.stop(t + dur + 0.05);
    // the heavy thud as the hope drops
    tone(95, 1.5, "sine", 0.6, 32);
    noise(0.12, 0.35, "lowpass", 180);
  },
  // A very short happy jingle for your goals
  jingle() {
    const notes: [number, number][] = [[659.25, 0.08], [783.99, 0.08], [1046.5, 0.08], [1318.5, 0.3]];
    let at = 0.05;
    for (const [f, d] of notes) {
      tone(f, d * 1.8, "triangle", 0.16, undefined, at);
      tone(f, d * 1.8, "square", 0.035, undefined, at);
      at += d;
    }
  },
  // Victory: a bright, bouncy little fanfare
  fanfare() {
    const melody: [number, number][] = [
      [523.25, 0.14], [659.25, 0.14], [783.99, 0.14], [1046.5, 0.28],
      [783.99, 0.14], [1046.5, 0.14], [1318.5, 0.8],
    ];
    let at = 0.5;
    let last = at;
    for (const [f, d] of melody) {
      tone(f, d * 1.7, "triangle", 0.18, undefined, at);
      tone(f, d * 1.7, "square", 0.04, undefined, at);
      last = at;
      at += d;
    }
    for (const f of [523.25, 659.25, 783.99, 1046.5]) tone(f, 1.1, "triangle", 0.09, undefined, last);
    tone(130.81, 1.2, "triangle", 0.2, undefined, last);
  },
  end(win: boolean) {
    sfx.whistle();
    if (win) { roar(1); sfx.fanfare(); } else sfx.sad();
  },
};

/* ---------- retro menu music: a little 8-bit loop, all synthesised ---------- */

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const BEAT = 0.19; // seconds per eighth note
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]; // C, Am, F, G
const BASS = [36, 33, 29, 31];
const N = null;
const MELODY: (number | null)[][] = [
  [76, 76, 79, N, 76, 74, 72, N], [72, 72, 76, N, 74, 72, 69, N], [69, 69, 72, N, 69, 72, 77, N], [79, N, 77, 76, 74, N, N, N],
  [79, 79, 84, N, 83, 79, 76, N], [76, 76, 81, N, 79, 76, 72, N], [77, 77, 81, N, 84, 81, 77, N], [74, 76, 77, 79, 83, N, N, N],
];

function chip(c: AudioContext, bus: GainNode, freq: number, at: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.setValueAtTime(vol * 0.8, at + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(bus);
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

function hit(c: AudioContext, bus: GainNode, at: number, dur: number, vol: number, freq: number) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(at);
}

const music = {
  bus: null as GainNode | null,
  timer: 0,
  step: 0,
  next: 0,
  playing: false,
  start() {
    const c = ac();
    if (!c || this.playing) return;
    if (!this.bus) { this.bus = c.createGain(); this.bus.connect(c.destination); }
    this.bus.gain.cancelScheduledValues(c.currentTime);
    this.bus.gain.setValueAtTime(0.0001, c.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(0.45, c.currentTime + 0.8);
    this.playing = true;
    this.step = 0;
    this.next = c.currentTime + 0.08;
    this.timer = window.setInterval(() => this.pump(), 80);
    this.pump();
  },
  stop() {
    if (!this.playing) return;
    this.playing = false;
    window.clearInterval(this.timer);
    if (actx && this.bus) {
      const g = this.bus.gain;
      g.cancelScheduledValues(actx.currentTime);
      g.setValueAtTime(Math.max(g.value, 0.0001), actx.currentTime);
      g.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.3);
    }
  },
  // schedule the next notes a little ahead of time so the beat stays steady
  pump() {
    if (!actx || !this.bus) return;
    while (this.next < actx.currentTime + 0.35) {
      this.note(actx, this.bus, this.step, this.next);
      this.next += BEAT;
      this.step = (this.step + 1) % 64;
    }
  },
  note(c: AudioContext, bus: GainNode, step: number, at: number) {
    const bar = Math.floor(step / 8);
    const i = step % 8;
    const chord = CHORDS[bar % 4];
    const lead = MELODY[bar][i];
    if (lead !== null) {
      const long = MELODY[bar][(i + 1) % 8] === null;
      chip(c, bus, mtof(lead), at, BEAT * (long ? 1.9 : 0.9), "square", 0.09);
    }
    chip(c, bus, mtof(chord[[0, 1, 2, 1, 0, 1, 2, 1][i]] + 12), at, BEAT * 0.55, "square", 0.03); // arpeggio
    if (i % 2 === 0) chip(c, bus, mtof(BASS[bar % 4] + (i % 4 === 0 ? 0 : 12)), at, BEAT * 1.6, "triangle", 0.24); // bass
    if (i === 0 || i === 4) chip(c, bus, 150, at, 0.12, "sine", 0.4, 45); // kick
    if (i === 2 || i === 6) hit(c, bus, at, 0.09, 0.14, 1500); // snare
    if (i % 2 === 1) hit(c, bus, at, 0.03, 0.05, 7000); // hi-hat
  },
};

/* ---------- crowd ---------- */

const PALETTE = ["#ef4444", "#3b82f6", "#f59e0b", "#22c55e", "#e5e7eb", "#a855f7", "#14b8a6"];
const SKINS = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];
interface Fan { x: number; y: number; c: number; k: number; s: number; ph: number; arm: boolean }

const FANS: Fan[] = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const fans: Fan[] = [];
  for (let row = 0; row < 3; row++) {
    for (let x = (row % 2) * 7; x < W + 10; x += 15) {
      fans.push({
        x: x + rnd() * 4, y: 12 + row * 17, c: rnd(),
        k: Math.floor(rnd() * PALETTE.length), s: Math.floor(rnd() * SKINS.length),
        ph: rnd() * 6.28, arm: rnd() < 0.6,
      });
    }
  }
  return fans;
})();

function drawCrowd(ctx: CanvasRenderingContext2D, now: number, level: number, mine: Team, other: Team) {
  ctx.fillStyle = "#08200f";
  ctx.fillRect(0, 0, W, 62);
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

/* ---------- drawing helpers ---------- */

function drawPitch(ctx: CanvasRenderingContext2D, now: number, level: number, mine: Team, other: Team) {
  ctx.fillStyle = "#0c3a20";
  ctx.fillRect(0, 0, W, 240);
  drawCrowd(ctx, now, level, mine, other);
  // floodlight glow
  for (const gx of [70, W - 70]) {
    const glow = ctx.createRadialGradient(gx, 0, 10, gx, 0, 260);
    glow.addColorStop(0, "rgba(255,255,230,0.22)");
    glow.addColorStop(1, "rgba(255,255,230,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 240);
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
  ctx.fillRect(0, 240, W, H - 240);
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
  ctx.beginPath(); ctx.moveTo(290, 240); ctx.lineTo(270, 295); ctx.lineTo(530, 295); ctx.lineTo(510, 240); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120, 240); ctx.lineTo(70, 475); ctx.moveTo(680, 240); ctx.lineTo(730, 475); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.ellipse(SPOT.x, SPOT.y + 12, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
}

// Where the ball last hit the net, so the net can ripple outwards from that spot
let netRipple: { x: number; y: number; t0: number } | null = null;
function netPush(px: number, py: number): [number, number] {
  if (!netRipple) return [0, 0];
  const dt = (performance.now() - netRipple.t0) / 1000;
  if (dt > 1.6) return [0, 0];
  const dx = px - netRipple.x, dy = py - netRipple.y;
  const dist = Math.hypot(dx, dy) || 1;
  const amp = 9 * Math.exp(-dist / 70) * Math.exp(-dt * 2.6) * Math.sin(dist / 8 - dt * 20);
  return [(dx / dist) * amp, (dy / dist) * amp];
}

// Goal net with depth: a smaller back panel, side and roof nets
function drawNet(ctx: CanvasRenderingContext2D) {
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

function drawFrame(ctx: CanvasRenderingContext2D) {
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

/* ----- people: flat colours with a clean dark outline ----- */

const OUTLINE = "rgba(0,0,0,0.3)";

// a limb drawn as a thick line with an outline underneath
function limb(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number, color: string) {
  ctx.lineCap = "round";
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = width + 2.4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// a rectangle with an outline underneath
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// A goalkeeper glove: neon cuff, padded palm, four fingers and a thumb. Drawn pointing along the arm.
function drawGlove(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, side: number) {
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

function drawKeeper(
  ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, raise: number, kind: DiveKind, now: number,
  color: string, skin: string, hair: string,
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
  ctx.fillText("1", 0, -8);
  // arms + gloves
  const bob = Math.sin(now / 160) * 3 * (1 - raise);
  for (const side of [-1, 1]) {
    const top = side === up;
    let tx: number, ty: number;
    if (kind === "low") { tx = side * 7; ty = top ? -86 : -80; }                     // both arms stretched out in front
    else if (kind === "high") { tx = top ? side * 5 : side * 22; ty = top ? -92 : -52; } // one arm reaching, one bent
    else if (kind === "jump") { tx = side * 15; ty = -88; }                          // star jump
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
  ctx.beginPath(); ctx.ellipse(0, -46, 10, 9, 0, Math.PI, 0); ctx.fill();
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

function drawTaker(
  ctx: CanvasRenderingContext2D, x: number, y: number, sc: number, swing: number, kick: number | null,
  kit: Team, celebrate: number, p: Player, moving: boolean, lift = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2); ctx.fill();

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
    aR = lerp(lerp(-0.95, 1.15, e), 0.08, celebrate);
    bR = lerp(lerp(1.25, 0.05, e), 0.05, celebrate);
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

  // arms: skin, short sleeve, hand
  for (const side of [-1, 1]) {
    const base = kick === null ? (side === -1 ? -aL : -aR) * 0.8 : side * 0.9;
    const a = lerp(base, side * (Math.PI - 0.45 + 0.4 * lift), celebrate);
    const arm = 27 * (1 + 0.35 * lift);
    const sx = side * 16;
    const sy = -91;
    const ex = sx + Math.sin(a) * arm + side * 4 * (1 - celebrate);
    const ey = sy + Math.cos(a) * arm;
    limb(ctx, sx, sy, ex, ey, 7, p.skin);
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, Math.PI * 2); ctx.fill();
    limb(ctx, sx, sy, lerp(sx, ex, SLEEVE), lerp(sy, ey, SLEEVE), 10, kit.shirt);
  }

  // neck and head, seen from behind (no ears)
  box(ctx, -4, -101, 8, 9, p.skin);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  if (p.style === "afro") {
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(0, -109, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (p.style === "long") {
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.moveTo(-10, -106); ctx.lineTo(-9, -86); ctx.quadraticCurveTo(0, -81, 9, -86); ctx.lineTo(10, -106);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = p.style === "bald" ? p.skin : p.style === "buzz" ? p.skin : p.hair;
    ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (p.style === "buzz") {
      ctx.fillStyle = p.hair;
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.ellipse(0, -106, 10, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

function pentagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * 2 * Math.PI) / 5;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// A proper football: shaded sphere, black pentagons, seams, rolling with the spin
function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, shadow?: Point) {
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

function drawReticle(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 24, y); ctx.lineTo(x - 8, y);
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 24, y);
  ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 24);
  ctx.stroke();
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number) {
  ctx.font = "bold 13px system-ui";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(cx - w / 2, y - 14, w, 20);
  ctx.fillStyle = "#fff";
  ctx.fillText(text, cx, y);
}

function drawMeter(ctx: CanvasRenderingContext2D, cx: number, v: number) {
  const w = 260, h = 18, x = cx - w / 2, y = 16;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  const zones: [number, number, string][] = [
    [0, 0.45, "#f59e0b"], [0.45, 0.745, "#eab308"], [0.745, 0.815, "#22c55e"], [0.815, 1, "#ef4444"],
  ];
  for (const [a, b, c] of zones) {
    ctx.fillStyle = c;
    ctx.fillRect(x + a * w, y, (b - a) * w, h);
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + v * w - 3, y - 6, 6, h + 12);
  drawLabel(ctx, "TAP TO STOP IN THE GREEN", cx, y + h + 26);
}

function drawCountdown(ctx: CanvasRenderingContext2D, cx: number, frac: number) {
  const w = 260, h = 10, x = cx - w / 2, y = 20;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = frac > 0.3 ? "#22c55e" : "#ef4444";
  ctx.fillRect(x, y, w * frac, h);
  drawLabel(ctx, "YOU'RE THE KEEPER: PICK A DIVE", cx, y + h + 26);
}

/* ---------- component ---------- */

/* ---------- icons (simple line icons, no emoji) ---------- */

const ICONS: Record<string, ReactNode> = {
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  swap: <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3a4.5 4.5 0 0 1 4.5 4.5V20" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14h1.2A3.8 3.8 0 0 1 22 17.8V19" /></>,
  goal: <path d="M1.5 18V7h21v11" />,
  swords: <><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" x2="19" y1="19" y2="13" /><line x1="16" x2="20" y1="16" y2="20" /><line x1="19" x2="21" y1="21" y2="19" /><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" /><line x1="5" x2="9" y1="14" y2="18" /><line x1="7" x2="4" y1="17" y2="20" /><line x1="3" x2="5" y1="19" y2="21" /></>,
  trophy: <><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></>,
  music: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
  "volume-2": <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></>,
  "volume-x": <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="22" x2="16" y1="9" y2="15" /><line x1="16" x2="22" y1="9" y2="15" /></>,
  vibrate: <><path d="m2 8 2 2-2 2 2 2-2 2" /><path d="m22 8-2 2 2 2-2 2 2 2" /><rect width="8" height="14" x="8" y="5" rx="1" /></>,
  "vibrate-off": <><path d="m2 8 2 2-2 2 2 2-2 2" /><path d="m22 8-2 2 2 2-2 2 2 2" /><rect width="8" height="14" x="8" y="5" rx="1" /><line x1="3" y1="3" x2="21" y2="21" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>,
  "chevron-left": <path d="m15 18-6-6 6-6" />,
  "chevron-right": <path d="m9 18 6-6-6-6" />,
  "arrow-right": <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  "help-circle": <><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" x2="12.01" y1="17" y2="17" /></>,
  "corner-up-left": <><polyline points="9 14 4 9 9 4" /><path d="M20 20v-7a4 4 0 0 0-4-4H4" /></>,
  "corner-up-right": <><polyline points="15 14 20 9 15 4" /><path d="M4 20v-7a4 4 0 0 1 4-4h12" /></>,
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

// The FIFA World Cup, cartoonised: the golden globe held up by two spiralling figures, on a base
// with malachite green bands. One set of shapes drives both the SVG icon and the canvas version.
const CUP_BODY = "M20 100 C22 92 25 88 25 82 C22 72 14 66 12 53 C10 45 12 38 16 33 L22 40 C26 46 34 46 38 40 L44 33 C48 38 50 45 48 53 C46 66 38 72 35 82 C35 88 38 92 40 100 Z";
const CUP_BLOBS = [
  "M19 13 C23 10 28 13 27 18 C26 22 29 25 27 30 C25 34 21 32 21 28 C20 24 15 22 17 18 Z",
  "M34 10 C38 8 43 11 41 15 C39 18 42 21 39 24 C35 26 33 21 34 17 Z",
  "M36 30 C40 27 44 30 42 34 C40 37 36 35 36 30 Z",
];
const CUP_ARMS = "M16 33 C20 42 24 54 25 66 M44 33 C40 42 36 54 35 66";
const CUP_BASE = [
  { d: "M20 100 H40 L41 108 H19 Z", green: true },
  { d: "M18 108 H42 V111 H18 Z", green: false },
  { d: "M18 111 H42 L45 124 H15 Z", green: true },
  { d: "M15 124 H45 V126 H15 Z", green: false },
];

function Cup({ size = 40 }: { size?: number }) {
  return (
    <svg className="cup" width={(size * 48) / 124} height={size} viewBox="6 3 48 124" aria-hidden="true">
      <defs>
        <linearGradient id="wcGold" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#a86a0c" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".6" stopColor="#f5b301" /><stop offset="1" stopColor="#8a540a" />
        </linearGradient>
        <radialGradient id="wcGlobe" cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#fff6c2" /><stop offset=".45" stopColor="#f5b301" /><stop offset="1" stopColor="#8a540a" />
        </radialGradient>
        <linearGradient id="wcGreen" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#07452a" /><stop offset=".4" stopColor="#1aa26a" /><stop offset="1" stopColor="#06402a" />
        </linearGradient>
      </defs>
      <circle cx="30" cy="24" r="21" fill="url(#wcGlobe)" stroke="#6b4204" strokeWidth="1.3" />
      {CUP_BLOBS.map((d) => <path key={d} d={d} fill="#9a5f08" opacity=".55" />)}
      <ellipse cx="22" cy="14" rx="5" ry="3" fill="#fffbe0" opacity=".65" transform="rotate(-30 22 14)" />
      <path d={CUP_BODY} fill="url(#wcGold)" stroke="#6b4204" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="30" cy="48" r="3.6" fill="url(#wcGold)" stroke="#6b4204" strokeWidth="1" />
      <path d={CUP_ARMS} fill="none" stroke="#6b4204" strokeWidth="1" opacity=".6" strokeLinecap="round" />
      <path d="M26 82 C24 72 18 66 16 54" fill="none" stroke="#fff3b0" strokeWidth="1.4" opacity=".6" strokeLinecap="round" />
      {CUP_BASE.map((p) => <path key={p.d} d={p.d} fill={p.green ? "url(#wcGreen)" : "url(#wcGold)"} stroke={p.green ? "#07452a" : "#6b4204"} strokeWidth=".9" strokeLinejoin="round" />)}
    </svg>
  );
}

function drawCup(ctx: CanvasRenderingContext2D, cx: number, bottom: number, h: number, sway: number) {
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

// The players lift the trophy: fireworks, confetti and the whole squad jumping
function Celebration({ team }: { team: Team }) {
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

// How to play
function HowTo({ onClose, onConfirm }: { onClose: () => void; onConfirm?: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">How to play</h2>
        <ol className="steps">
          <li>
            <Icon name="target" size={28} />
            <div><b>1. Aim</b><p>Touch or click the pitch itself, the green area where the goal is. Touching outside it does nothing. Move the mouse over the goal, or drag your finger, then click (or lift your finger) to lock the target. On a keyboard: arrow keys, then Space.</p></div>
          </li>
          <li>
            <Icon name="zap" size={28} />
            <div>
              <b>2. Power</b>
              <p>A bar fills and empties. Tap or click again to shoot while it is in the green zone. Too soft and the keeper reaches it. Too hard and it flies over the bar.</p>
              <div className="minimeter" aria-hidden="true"><span className="zone" /><span className="needle" /></div>
            </div>
          </li>
          <li>
            <Icon name="corner-up-right" size={28} />
            <div><b>3. Swerve (optional)</b><p>Before you shoot, choose Swerve left or Swerve right under the pitch to bend the ball.</p></div>
          </li>
          <li>
            <Icon name="shield" size={28} />
            <div><b>4. Be the keeper</b><p>In vs Computer and World Cup the computer shoots too. When it does, click where you want to dive (left, centre or right, high or low) before the timer runs out.</p></div>
          </li>
        </ol>
        <div className="modelist">
          <div><b>vs CPU</b><span>Best of five, then sudden death</span></div>
          <div><b>Survival</b><span>Keep scoring until you miss</span></div>
          <div><b>World Cup</b><span>Win four shootouts</span></div>
          <div><b>Practice</b><span>Five penalties</span></div>
        </div>
        <button className="restart" onClick={onConfirm ?? onClose}>{onConfirm ? "Got it, kick off!" : "Got it"}</button>
      </div>
    </div>
  );
}

function Star() {
  return (
    <svg className="star" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26" />
    </svg>
  );
}

// Real flags: the detailed SVGs from the open-source flag-icons set (MIT), stored in public/flags
const FLAG_CODES: Record<string, string> = {
  Brazil: "br", Germany: "de", Italy: "it", Argentina: "ar", France: "fr", Spain: "es", England: "gb-eng", Netherlands: "nl",
  Portugal: "pt", Japan: "jp", Morocco: "ma", Mexico: "mx", Senegal: "sn", Uruguay: "uy", Croatia: "hr", Colombia: "co",
};

function Flag({ name }: { name: string }) {
  return <img className="flag" src={`/flags/${FLAG_CODES[name]}.svg`} width={60} height={45} alt="" draggable={false} />;
}

// The shirt and the shorts are drawn in boxes of exactly the same size
function KitPiece({ t, part }: { t: Team; part: "shirt" | "shorts" }) {
  const id = `stripe-${t.name}`;
  const shirt = part === "shirt";
  return (
    <svg className="kitpiece" viewBox="0 0 44 38" aria-hidden="true">
      {shirt && t.stripe && (
        <defs>
          <pattern id={id} width="8" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill={t.shirt} />
            <rect x="4" width="4" height="4" fill={t.stripe} />
          </pattern>
        </defs>
      )}
      {shirt && t.check && (
        <defs>
          <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={t.shirt} />
            <rect width="4" height="4" fill={t.check} />
            <rect x="4" y="4" width="4" height="4" fill={t.check} />
          </pattern>
        </defs>
      )}
      <path
        d={shirt ? "M14 1 L22 7 L30 1 L43 9 L38 19 L33 16 L33 37 L11 37 L11 16 L6 19 L1 9 Z" : "M5 1 H39 L43 37 H25.5 L22 20 L18.5 37 H1 Z"}
        fill={shirt ? (t.stripe || t.check ? `url(#${id})` : t.shirt) : t.shorts}
        stroke="rgba(0,0,0,.45)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface Slide { key: string; node: ReactNode }

// A row of cards you swipe (or use the arrows). The card in the middle is the chosen one.
function Carousel({ slides, index, onChange, label, size }: {
  slides: Slide[]; index: number; onChange: (i: number) => void; label: string; size: "sm" | "md" | "lg" | "df";
}) {
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const centre = (i: number, smooth: boolean) => {
    const el = box.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2, behavior: "auto" }); void smooth; // jump straight there: animated scrolling felt slow
  };
  const nearest = () => {
    const el = box.current!;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0, bd = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const h = c as HTMLElement;
      const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - mid);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  useLayoutEffect(() => { centre(index, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nearest() !== index) centre(index, true); }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // once the swipe has settled, the card in the middle becomes the choice
  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { const n = nearest(); if (n !== index) onChange(n); }, 40);
  };
  const go = (d: number) => onChange(Math.min(slides.length - 1, Math.max(0, index + d)));
  return (
    <div
      className="carousel"
      role="group"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); go(1); } }}
    >
      <button className="arrow l" aria-label="Previous" disabled={index === 0} onClick={() => go(-1)}><Icon name="chevron-left" size={22} /></button>
      <div className={`track ${size}`} ref={box} onScroll={onScroll}>
        {slides.map((sl, i) => (
          <div key={sl.key} className={`slide ${i === index ? "on" : ""}`} aria-current={i === index} onClick={() => i !== index && onChange(i)}>
            {sl.node}
          </div>
        ))}
      </div>
      <button className="arrow r" aria-label="Next" disabled={index === slides.length - 1} onClick={() => go(1)}><Icon name="chevron-right" size={22} /></button>
      <div className="pips" aria-hidden="true">{slides.map((sl, i) => <i key={sl.key} className={i === index ? "on" : ""} />)}</div>
    </div>
  );
}

function HeroBall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath(); ctx.ellipse(48, 88, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawBall(ctx, 48, 48, 38, 0.5);
  }, []);
  return <canvas ref={ref} className="heroball" width={192} height={192} aria-hidden="true" />;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewW = useRef(W);
  const aiming = useRef(false);
  const particles = useRef<Particle[]>([]);
  const lastNow = useRef(0);

  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [team, setTeam] = useState<Team>(() => TEAMS.find((t) => t.name === load("ps-team")) ?? TEAMS[0]);
  const [mode, setMode] = useState<Mode>(() => MODES.find((m) => m.id === load("ps-mode2"))?.id ?? "vs");
  const [scores, setScores] = useState<Scores>(loadScores);
  const [hud, setHud] = useState<Hud>({ you: 0, cpu: 0, yourHist: [], cpuHist: [] });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [ui, setUi] = useState<Phase>("aim");
  const [curve, setCurve] = useState<-1 | 0 | 1>(0);
  const [mute, setMute] = useState(() => load("ps-mute") === "1");
  const [vib, setVib] = useState(() => load("ps-vib") !== "0");
  const [diff, setDiff] = useState<DiffId>(() => { const d = load("ps-diff"); return d === "easy" || d === "hard" ? d : "normal"; });
  const [help, setHelp] = useState<"menu" | "start" | null>(null);
  const [lobby, setLobby] = useState<null | { phase: "menu" | "hosting" | "joining" | "error"; code?: string; msg?: string }>(null);
  const [joinCode, setJoinCode] = useState("");
  const room = useRef<Room | null>(null);
  const onl = useRef<{ host: boolean; remoteDive: { k: number; i: number } | null; pending: number | null; friend: string; round: number; me: boolean; them: boolean }>({ host: false, remoteDive: null, pending: null, friend: "Friend", round: 0, me: false, them: false });
  const [picker, setPicker] = useState<null | { title: string; current?: string; onPick: (t: Team) => void }>(null);
  const [pass, setPass] = useState<null | { title: string; sub: string; btn: string; go: () => void }>(null);
  const local = useRef<{ opp: Team | null; round: number; power: number }>({ opp: null, round: 0, power: 0.78 });
  const [rematch, setRematch] = useState<"none" | "me" | "them">("none");
  const [keeperLabel, setKeeperLabel] = useState("");
  const [vibMsg, setVibMsg] = useState("");
  const [tip, setTip] = useState(() => load("ps-tip") !== "1");
  const [musicOn, setMusicOn] = useState(() => load("ps-music") !== "0");
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const cup = useRef<{ round: number; opps: Team[] }>({ round: 0, opps: [] });
  const trail = useRef<{ x: number; y: number; r: number }[]>([]);

  const g = useRef<Game>(newGame(mode, TEAMS[1]));
  const teamRef = useRef(team);
  const scoresRef = useRef(scores);
  teamRef.current = team;
  scoresRef.current = scores;
  muted = mute;
  vibOn = vib;

  // A shared link (?room=CODE) opens the game straight into joining that room
  useEffect(() => {
    const code = cleanCode(new URLSearchParams(location.search).get("room") ?? "");
    if (code.length === 5) {
      history.replaceState(null, "", location.pathname);
      setMode("online");
      setJoinCode(code);
      setLobby({ phase: "menu" }); // the guest can pick a team first, then tap Join
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember the latest choices as soon as they change
  useEffect(() => {
    store("ps-team", team.name);
    store("ps-mode2", mode);
    store("ps-diff", diff);
  }, [team, mode, diff]);

  // The crowd murmur belongs to the match, so it is silent on the home screen
  useEffect(() => { if (ambient) applyAmbient(screen === "game"); }, [screen]);

  // Menu music. Browsers only allow sound after a first tap, so the first tap or key starts it.
  useEffect(() => {
    if (screen !== "menu" || !musicOn || mute) { music.stop(); return; }
    music.start();
    const unlock = () => { ac(); music.start(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [screen, musicOn, mute]);

  // The animation loop lives in an effect that only runs once, so it calls the
  // latest versions of these functions through this ref.
  const api = useRef({
    flightEnd: (_now: number) => {},
    resultEnd: (_now: number) => {},
    saveTimeout: () => {},
    key: (_e: KeyboardEvent) => {},
    net: (_m: Msg) => {},
    netClosed: () => {},
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    // On narrow screens show only the middle of the pitch so the goal is bigger
    const resize = () => {
      viewW.current = window.innerWidth < 640 ? 560 : W;
      canvas.width = viewW.current;
      canvas.height = H;
    };
    resize();
    window.addEventListener("resize", resize);
    const onKey = (e: KeyboardEvent) => api.current.key(e);
    window.addEventListener("keydown", onKey);
    const onInstall = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);

    const update = (now: number) => {
      const s = g.current;
      if (s.phase === "runup" && now - s.t0 >= RUNUP_MS) {
        s.phase = "flight";
        s.t0 = now;
        setUi("flight");
        sfx.kick();
        buzz(60);
      } else if (s.phase === "flight" && now - s.t0 >= s.flightMs) {
        api.current.flightEnd(now);
      } else if (s.phase === "result" && now - s.t0 >= RESULT_MS) {
        api.current.resultEnd(now);
      } else if (s.phase === "save" && now - s.t0 >= SAVE_MS) {
        api.current.saveTimeout();
      }
    };

    const draw = (now: number) => {
      const s = g.current;
      const mine = teamRef.current;
      const other = s.cpuTeam;
      const kicker = s.turn === "you" ? mine : other;
      const defender = s.turn === "you" ? other : mine;
      let kit = kicker;
      if (s.takerIdx === GK_IDX) {
        const gk = keeperKit(kicker, defender);
        kit = { ...kicker, shirt: gk, stripe: undefined, check: undefined, shorts: "#1f2937", socks: "#e5e7eb", num: colourDist(gk, "#111827") < 140 ? "#f8fafc" : "#111827" };
      }
      const keeperColor = keeperKit(defender, kit);
      const el = now - s.t0;
      const dt = Math.min(0.05, (now - lastNow.current) / 1000);
      lastNow.current = now;

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      const hitIt = s.outcome === "goal" || s.outcome === "post" || s.outcome === "bar";
      const sh = s.phase === "result" && hitIt && el < 280 ? (1 - el / 280) * 4 : 0;
      ctx.translate(-(W - viewW.current) / 2 + (Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
      const level = s.cheerPower * clamp(1 - (now - s.cheerT) / 2600);
      drawPitch(ctx, now, level, mine, other);
      drawNet(ctx);

      // keeper
      let pose: ReturnType<typeof keeperPose> = { x: 400, y: 195, rot: 0, raise: 0, kind: "stay" };
      if (s.phase === "flight") pose = keeperPose(s.dive, diveProgress(el));
      else if (s.phase === "result") pose = keeperPose(s.dive, diveProgress(s.flightMs + el));
      else if (s.phase === "done") pose = keeperPose(s.dive, 1);
      else { pose.x = 400 + Math.sin(now / 220) * 8; pose.y = 195 + Math.sin(now / 300) * 2; }
      const keeperLook = (s.turn === "you" ? other : mine).squad[GK_IDX];
      drawKeeper(ctx, pose.x, pose.y, pose.rot, pose.raise, pose.kind, now, keeperColor, keeperLook.skin, keeperLook.hair);
      drawFrame(ctx);

      // taker
      const scored = s.outcome === "goal" && (s.phase === "result" || s.phase === "done");
      let tx = 300, ty = 492, swing = 0, kick: number | null = null, celebrate = 0;
      if (s.phase === "runup") {
        const p = clamp(el / RUNUP_MS);
        tx = lerp(300, 362, p);
        ty = lerp(492, 438, p);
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
        by = ground - Math.sin(Math.PI * p) * lerp(95, 45, s.power);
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
      drawTaker(ctx, tx, ty, player.h, swing, s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" ? null : kick, kit, celebrate, player, moving);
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
      const vw = viewW.current;
      const vg = ctx.createRadialGradient(vw / 2, H * 0.5, H * 0.35, vw / 2, H * 0.5, Math.max(vw, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, vw, H);

      if (s.phase === "power") drawMeter(ctx, viewW.current / 2, powerAt(now, s.t0));
      if (s.phase === "save") drawCountdown(ctx, viewW.current / 2, clamp(1 - el / SAVE_MS));
    };

    const frame = (now: number) => {
      update(now);
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  /* ----- game flow ----- */

  function syncHud() {
    const s = g.current;
    setHud({ you: s.you, cpu: s.cpu, yourHist: [...s.yourHist], cpuHist: [...s.cpuHist] });
  }

  function spawnConfetti() {
    const s = g.current;
    const colors = [teamRef.current.shirt, "#ffffff", "#fde047", s.cpuTeam.shirt];
    for (let i = 0; i < 70; i++) {
      particles.current.push({
        x: GOAL.x + Math.random() * GOAL.w, y: GOAL.y - 10,
        vx: (Math.random() - 0.5) * 280, vy: -120 - Math.random() * 260,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        c: colors[Math.floor(Math.random() * colors.length)], life: 1.8,
      });
    }
  }

  function flightEnd(now: number) {
    const s = g.current;
    const o = s.outcome;
    const mine = s.turn === "you";
    s.phase = "result";
    s.t0 = now;
    if (mine) { s.yourHist.push(o); if (o === "goal") s.you += 1; }
    else { s.cpuHist.push(o); if (o === "goal") s.cpu += 1; }

    const good = mine ? o === "goal" : o !== "goal"; // good for the player
    if (o === "goal") { sfx.net(); netRipple = { x: clamp(s.target.x, GOAL.x + 26, GOAL.x + GOAL.w - 26), y: clamp(s.target.y, GOAL.y + 14, GOAL.y + GOAL.h), t0: performance.now() }; }
    if (o === "saved") sfx.slap();
    if (o === "post") sfx.post();
    if (o === "bar") sfx.bar();
    buzz(
      o === "goal" ? (mine ? [120, 70, 120, 70, 350] : [500])
      : o === "saved" ? (mine ? [300] : [100, 60, 250])
      : o === "missed" ? [250] : [80, 70, 80],
    );
    if (good) roar(mine && o === "goal" ? 1 : 0.55); else sfx.sad();
    if (good) { s.cheerT = now; s.cheerPower = mine && o === "goal" ? 1 : 0.5; }
    if (mine && o === "goal") { spawnConfetti(); sfx.jingle(); }

    const text = mine
      ? { goal: "GOAL!", saved: "SAVED!", missed: "MISSED!", post: "POST!", bar: "BAR!" }[o]
      : { goal: "CONCEDED!", saved: "YOU SAVED IT!", missed: "THEY MISSED!", post: "OFF THE POST!", bar: "OFF THE BAR!" }[o];
    setBanner({ text, tone: o === "post" || o === "bar" ? "neutral" : good ? "good" : "bad" });
    setUi("result");
    syncHud();
  }

  function addScore(m: "shots" | "survival", score: number): boolean {
    const list = [...scoresRef.current[m]];
    const prevBest = list.length ? list[0].s : -1;
    if (score > 0) {
      list.push({ s: score, t: teamRef.current.name, d: new Date().toISOString().slice(0, 10) });
      list.sort((a, b) => b.s - a.s);
      list.splice(5);
      store(`ps-hs-${m}`, JSON.stringify(list));
      setScores((prev) => ({ ...prev, [m]: list }));
    }
    return score > 0 && score > prevBest;
  }

  function finishGame() {
    const s = g.current;
    s.phase = "done";
    setUi("done");
    if (versus(s.mode)) {
      const win = s.you > s.cpu;
      const mineName = teamRef.current.name;
      const result = `${mineName} ${s.you} – ${s.cpu} ${s.cpuTeam.name}`;
      if (s.mode === "local") {
        setFinish({ title: win ? "Player 1 wins!" : "Player 2 wins!", detail: result, newBest: false });
        sfx.end(true);
      } else if (s.mode === "online") {
        setFinish({ title: win ? "You win!" : "You lose", detail: result, newBest: false });
        sfx.end(win);
      } else if (s.mode === "vs") {
        const rec = { ...scoresRef.current.vs };
        if (win) rec.w += 1; else rec.l += 1;
        store("ps-vs", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, vs: rec }));
        setFinish({ title: win ? "You win!" : "You lose", detail: result, newBest: false });
        sfx.end(win);
      } else {
        const round = cup.current.round;
        const rec = { ...scoresRef.current.cup };
        if (round > rec.r) rec.r = round;
        const champion = win && round === ROUNDS.length - 1;
        if (champion) rec.t += 1;
        store("ps-cup", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, cup: rec }));
        if (champion) {
          setFinish({ title: "WORLD CHAMPIONS!", detail: `${result} in the final`, newBest: false, trophy: true });
          for (let i = 0; i < 4; i++) setTimeout(spawnConfetti, i * 500);
          buzz([200, 100, 200, 100, 500]);
        } else if (win) {
          setFinish({ title: `${ROUNDS[round]} won!`, detail: `${result}. Next: ${ROUNDS[round + 1]} vs ${cup.current.opps[round + 1].name}`, newBest: false, next: ROUNDS[round + 1] });
        } else {
          setFinish({ title: "Knocked out", detail: `${result} in the ${ROUNDS[round].toLowerCase()}`, newBest: false });
        }
        sfx.end(win);
      }
    } else {
      const newBest = s.mode === "survival" ? addScore("survival", s.you) : false;
      setFinish({
        title: s.mode === "survival"
          ? `${s.you} in a row`
          : s.you >= 4 ? "Champion!" : s.you >= 3 ? "Not bad!" : "Keep practising!",
        detail: s.mode === "survival" ? "Streak ended" : `${teamRef.current.name} scored ${s.you} out of ${TOTAL_SHOTS}`,
        newBest,
      });
      sfx.end(s.you >= 3);
    }
  }

  function resultEnd(now: number) {
    const s = g.current;
    setBanner(null);
    let over = false;
    if (s.mode === "shots") over = s.yourHist.length >= TOTAL_SHOTS;
    else if (s.mode === "survival") over = s.outcome !== "goal";
    else {
      // both sides have kicked the same number of times: stop if the five are done and it is not level
      if (s.yourHist.length === s.cpuHist.length && s.yourHist.length >= TOTAL_SHOTS) over = s.you !== s.cpu; // sudden death if level
      // Decided early: the trailing side can no longer catch up within the five regulation kicks
      if (!over && Math.max(s.yourHist.length, s.cpuHist.length) <= TOTAL_SHOTS) {
        const remY = TOTAL_SHOTS - s.yourHist.length, remC = TOTAL_SHOTS - s.cpuHist.length;
        if (s.you > s.cpu + remC || s.cpu > s.you + remY) over = true;
      }
    }
    if (over) { finishGame(); return; }
    if (versus(s.mode)) s.turn = s.turn === "you" ? "cpu" : "you";
    s.takerIdx = (s.turn === "you" ? s.yourHist.length : s.cpuHist.length + 2) % NUMBERS.length;
    if (s.mode === "local") { beginKick(); return; }
    s.phase = s.turn === "cpu" ? "save" : "aim";
    s.t0 = now;
    setUi(s.phase);
  }

  // Work out where the ball goes, whether the keeper gets there, then start the run-up
  function launch(aim: Point, power: number, shotCurve: -1 | 0 | 1, dive: Dive) {
    const s = g.current;
    const dev = power - 0.78;
    const spread = dev > 0 ? Math.max(0, dev - 0.08) * 260 : Math.max(0, -dev - 0.08) * 120;
    const mag = (spread + (shotCurve !== 0 ? 10 : 0)) * (0.4 + Math.random() * 0.6);
    const ang = Math.random() * Math.PI * 2;
    const lob = power > 0.92 ? (power - 0.92) * 600 : 0;
    const t = {
      x: clamp(aim.x + Math.cos(ang) * mag, GOAL.x - 90, GOAL.x + GOAL.w + 90),
      y: clamp(aim.y + Math.sin(ang) * mag - lob, GOAL.y - 70, GOAL.y + GOAL.h - 8),
    };
    s.target = t;
    s.power = power;
    s.shotCurve = shotCurve;
    s.flightMs = lerp(950, 470, power);
    s.dive = dive;

    const kp = keeperPose(dive, diveProgress(s.flightMs));
    const topCorner = t.y < GOAL.y + GOAL.h * 0.34 && (t.x < GOAL.x + GOAL.w * 0.2 || t.x > GOAL.x + GOAL.w * 0.8);
    const bonus = (power < 0.45 ? 1.25 : 1) * (topCorner ? 1.18 : 1); // weak shots and top corners get reached more
    const skill = s.turn === "you" ? (cfg.reach + (s.mode === "worldcup" ? cup.current.round * 0.02 : 0)) * keeperStyle.reachMul : 2 - cfg.reach;
    const rx = (dive.wide ? 78 : 44) * bonus * skill;
    const ry = (dive.wide ? 40 : 60) * bonus * skill;
    const right = GOAL.x + GOAL.w;
    const hitPost = (Math.abs(t.x - GOAL.x) <= 10 || Math.abs(t.x - right) <= 10) && t.y >= GOAL.y - 10 && t.y <= GOAL.y + GOAL.h;
    const hitBar = Math.abs(t.y - GOAL.y) <= 10 && t.x >= GOAL.x - 10 && t.x <= right + 10;
    const outside = t.x < GOAL.x || t.x > right || t.y < GOAL.y;
    const reached = ((t.x - kp.x) / rx) ** 2 + ((t.y - kp.y) / ry) ** 2 < 1;
    const nearBar = Math.abs(t.y - GOAL.y) < Math.min(Math.abs(t.x - GOAL.x), Math.abs(t.x - right));
    s.outcome = hitPost && hitBar ? (nearBar ? "bar" : "post") : hitPost ? "post" : hitBar ? "bar" : outside ? "missed" : reached ? "saved" : "goal";

    s.phase = "runup";
    s.t0 = performance.now();
    setUi("runup");
    sfx.whistle();
    if (s.mode === "online") {
      room.current?.send({ t: "shot", k: kickNo(), tx: t.x, ty: t.y, power, curve: shotCurve, flight: s.flightMs, outcome: s.outcome, i: Math.max(0, DIVES.indexOf(dive)) });
    }
  }

  // ----- online play -----
  const kickNo = () => g.current.yourHist.length + g.current.cpuHist.length;

  // ----- pass the phone (two players, one device) -----
  function beginKick() {
    const s = g.current;
    s.phase = "wait";
    s.t0 = performance.now();
    setUi("wait");
    const [shooter, keeper] = s.turn === "you" ? ["Player 1", "Player 2"] : ["Player 2", "Player 1"];
    setPass({
      title: `${shooter}: you shoot`,
      sub: `${keeper}, look away and don't peek!`,
      btn: "I'm ready",
      go: () => { setPass(null); g.current.phase = "aim"; g.current.t0 = performance.now(); setUi("aim"); },
    });
  }

  function startLocal(opp: Team, round = 0) {
    ac();
    applyAmbient(true);
    cfg = DIFFS.normal;
    powerPeriod = cfg.period;
    keeperStyle = { name: "", note: "", readMul: 1, reachMul: 1 };
    setKeeperLabel("");
    local.current = { opp, round, power: 0.78 };
    const keep = g.current.curve;
    g.current = newGame("local", awayKit(opp, teamRef.current));
    g.current.curve = keep;
    g.current.turn = round % 2 === 0 ? "you" : "cpu";
    g.current.takerIdx = g.current.turn === "you" ? 0 : 2;
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setPicker(null);
    syncHud();
    setScreen("game");
    beginKick();
  }

  function changeLocalTeams() {
    setPicker({
      title: "Player 1: pick your team",
      current: team.name,
      onPick: (t) => {
        setTeam(t);
        teamRef.current = t;
        store("ps-team", t.name);
        setPicker({ title: "Player 2: pick your team", current: local.current.opp?.name, onPick: (o) => startLocal(o, 0) });
      },
    });
  }

  function sendDive() {
    const s = g.current;
    room.current?.send({ t: "dive", k: kickNo(), i: Math.max(0, DIVES.indexOf(s.dive)) });
    s.phase = "wait";
    setUi("wait");
  }

  function onlineMsg(m: Msg) {
    const s = g.current;
    if (m.t === "hello") { onl.current.friend = m.team; onl.current.round = 0; startOnline(m.team); return; }
    if (m.t === "team") { onl.current.friend = m.team; return; }
    if (m.t === "rematch") {
      onl.current.them = true;
      if (onl.current.me) doRematch(); else setRematch("them");
      return;
    }
    if (m.t === "bye") { friendLeft(); return; }
    if (s.mode !== "online") return;
    if (m.t === "dive") {
      onl.current.remoteDive = { k: m.k, i: m.i };
      if (s.phase === "wait" && s.turn === "you" && onl.current.pending !== null && m.k === kickNo()) {
        const power = onl.current.pending;
        onl.current.pending = null;
        launch(s.locked, power, s.curve, DIVES[m.i] ?? DIVES[2]);
      }
    } else if (m.t === "shot") {
      if (s.turn !== "cpu" || s.phase !== "wait" || m.k !== kickNo()) return;
      s.target = { x: m.tx, y: m.ty };
      s.power = m.power;
      s.shotCurve = m.curve as -1 | 0 | 1;
      s.flightMs = m.flight;
      s.outcome = m.outcome as Outcome;
      s.dive = DIVES[m.i] ?? s.dive;
      s.phase = "runup";
      s.t0 = performance.now();
      setUi("runup");
      sfx.whistle();
    }
  }

  function pickOnlineTeam(t: Team) {
    setTeam(t);
    teamRef.current = t;
    store("ps-team", t.name);
    room.current?.send({ t: "team", team: t.name });
    setPicker(null);
  }

  function askRematch() {
    onl.current.me = true;
    room.current?.send({ t: "rematch" });
    if (onl.current.them) doRematch(); else setRematch("me");
  }

  function doRematch() {
    onl.current.round += 1;
    startOnline(onl.current.friend);
  }

  function friendLeft() {
    const s = g.current;
    if (s.mode !== "online" || s.phase === "done") return;
    s.phase = "done";
    setUi("done");
    setBanner(null);
    setFinish({ title: "Friend left", detail: "The connection was closed.", newBest: false });
  }

  function closeRoom(tell = true) {
    if (tell) room.current?.send({ t: "bye" });
    room.current?.close();
    room.current = null;
  }

  const handlers = () => ({
    onOpen: () => { room.current?.send({ t: "hello", team: teamRef.current.name }); },
    onMsg: (m: Msg) => api.current.net(m),
    onClose: () => api.current.netClosed(),
    onError: (why: string) => setLobby({ phase: "error", msg: why }),
  });

  async function createRoom() {
    closeRoom(false);
    for (let tries = 0; tries < 4; tries++) {
      const code = newCode();
      setLobby({ phase: "hosting", code });
      try {
        room.current = await hostRoom(code, handlers());
        return;
      } catch (e) {
        if ((e as Error).message !== "taken") { setLobby({ phase: "error", msg: "Could not reach the matchmaking service. Check your connection and try again." }); return; }
      }
    }
    setLobby({ phase: "error", msg: "Could not create a room. Try again." });
  }

  async function joinFriend(code: string) {
    const c = cleanCode(code);
    if (c.length < 5) { setLobby({ phase: "error", msg: "Enter the 5-character room code." }); return; }
    closeRoom(false);
    setLobby({ phase: "joining", code: c });
    try { room.current = await joinRoom(c, handlers()); }
    catch { setLobby({ phase: "error", msg: "Could not reach the matchmaking service. Check your connection and try again." }); }
  }

  function startOnline(friendTeam: string) {
    if (!room.current) return;
    ac();
    applyAmbient(true);
    cfg = DIFFS.normal;
    powerPeriod = cfg.period;
    keeperStyle = { name: "", note: "", readMul: 1, reachMul: 1 };
    setKeeperLabel("");
    const opp = TEAMS.find((t) => t.name === friendTeam) ?? TEAMS[1];
    const host = room.current.host;
    const round = onl.current.round;
    onl.current = { host, remoteDive: null, pending: null, friend: friendTeam, round, me: false, them: false };
    setRematch("none");
    const first = host === (round % 2 === 0); // the kicker who starts swaps with every rematch
    const keep = g.current.curve;
    g.current = newGame("online", awayKit(opp, teamRef.current));
    g.current.curve = keep;
    g.current.turn = first ? "you" : "cpu";
    g.current.phase = first ? "aim" : "save";
    g.current.t0 = performance.now();
    g.current.takerIdx = first ? 0 : 2;
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setLobby(null);
    setUi(g.current.phase);
    syncHud();
    setScreen("game");
  }

  // Your kick: the computer keeper picks a dive
  function shoot(power: number) {
    const s = g.current;
    if (s.phase !== "power") return;
    if (s.mode === "local") {
      local.current.power = power;
      s.phase = "wait";
      setUi("wait");
      const [shooter, keeper] = s.turn === "you" ? ["Player 1", "Player 2"] : ["Player 2", "Player 1"];
      setPass({
        title: `${keeper}: you're the keeper`,
        sub: `Pass the phone to ${keeper}. ${shooter}, hands off!`,
        btn: "I'm ready",
        go: () => { setPass(null); g.current.phase = "save"; g.current.t0 = performance.now(); setUi("save"); },
      });
      return;
    }
    if (s.mode === "online") {
      const d = onl.current.remoteDive;
      if (d && d.k === kickNo()) launch(s.locked, power, s.curve, DIVES[d.i] ?? DIVES[2]);
      else { onl.current.pending = power; s.phase = "wait"; setUi("wait"); }
      return;
    }
    const cupBoost = s.mode === "worldcup" ? cup.current.round * 0.05 : 0;
    const base = Math.min(0.65, cfg.read + cupBoost + (s.mode === "survival" ? 0.04 * s.you : 0));
    const w = GOAL.w, top = s.locked.y < GOAL.y + GOAL.h * 0.34;
    const corner = top && (s.locked.x < GOAL.x + w * 0.2 || s.locked.x > GOAL.x + w * 0.8);
    // the keeper watches the top corners more closely, because they are the classic spot
    const cornerRead = Math.min(0.7, 0.2 + cfg.read);
    const readChance = Math.min(0.85, (corner ? Math.max(base, cornerRead) * (s.curve !== 0 ? 0.6 : 1) : s.curve !== 0 ? base * 0.25 : base) * keeperStyle.readMul);
    const dive = Math.random() < readChance ? nearestDive(s.locked) : DIVES[Math.floor(Math.random() * DIVES.length)];
    launch(s.locked, power, s.curve, dive);
  }

  // Computer's kick: you are the keeper and already picked s.dive
  function cpuShoot() {
    const s = g.current;
    const base = CPU_AIMS[Math.floor(Math.random() * CPU_AIMS.length)];
    const aim = { x: base.x + (Math.random() - 0.5) * 30, y: base.y + (Math.random() - 0.5) * 20 };
    const power = cfg.cpuMin + Math.random() * cfg.cpuRange;
    const swerve: -1 | 0 | 1 = Math.random() < 0.2 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    launch(aim, power, swerve, s.dive);
  }

  function chooseDive(p: Point) {
    const s = g.current;
    if (s.phase !== "save") return;
    s.dive = nearestDive(p);
    if (s.mode === "local") launch(s.locked, local.current.power, s.curve, s.dive);
    else if (s.mode === "online") sendDive();
    else cpuShoot();
  }

  function lockAim(t: Point) {
    const s = g.current;
    s.hover = t;
    s.locked = t;
    s.phase = "power";
    s.t0 = performance.now();
    setUi("power");
  }

  api.current = {
    flightEnd,
    resultEnd,
    saveTimeout: () => {
      const s = g.current;
      s.dive = DIVES[2];
      if (s.mode === "local") launch(s.locked, local.current.power, s.curve, s.dive);
      else if (s.mode === "online") sendDive();
      else cpuShoot();
    },
    net: onlineMsg,
    netClosed: friendLeft,
    key: (e: KeyboardEvent) => {
      if (screen !== "game" || finish) return;
      const s = g.current;
      const moves: Record<string, Point> = {
        ArrowLeft: { x: -16, y: 0 }, ArrowRight: { x: 16, y: 0 }, ArrowUp: { x: 0, y: -12 }, ArrowDown: { x: 0, y: 12 },
      };
      if ((s.phase === "aim" || s.phase === "save") && moves[e.code]) {
        e.preventDefault();
        s.hover = {
          x: clamp(s.hover.x + moves[e.code].x, GOAL.x - 50, GOAL.x + GOAL.w + 50),
          y: clamp(s.hover.y + moves[e.code].y, GOAL.y - 40, GOAL.y + GOAL.h - 8),
        };
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        ac();
        if (s.phase === "aim") lockAim(s.hover);
        else if (s.phase === "power") shoot(powerAt(performance.now(), s.t0));
        else if (s.phase === "save") chooseDive(s.hover);
      }
    },
  };

  /* ----- input ----- */

  function toCanvas(e: React.PointerEvent<HTMLCanvasElement>, lifted = true) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scale = viewW.current / rect.width;
    // on touch screens the reticle sits above the finger so it stays visible
    const lift = lifted && e.pointerType === "touch" ? 60 * scale : 0;
    const x = (e.clientX - rect.left) * scale + (W - viewW.current) / 2;
    const y = (e.clientY - rect.top) * scale - lift;
    return {
      x: clamp(x, GOAL.x - 50, GOAL.x + GOAL.w + 50),
      y: clamp(y, GOAL.y - 40, GOAL.y + GOAL.h - 8),
    };
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const s = g.current;
    if (s.phase === "save" && e.pointerType === "mouse") s.hover = toCanvas(e, false);
    else if (s.phase === "aim" && (e.pointerType === "mouse" || aiming.current)) s.hover = toCanvas(e);
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    ac(); // unlock audio on the first tap
    if (tip) { setTip(false); store("ps-tip", "1"); }
    const s = g.current;
    // buzz inside the tap itself: Android only allows vibration straight from a user gesture on some browsers
    if (s.phase === "power") { buzz(70); shoot(powerAt(performance.now(), s.t0)); return; }
    if (s.phase === "save") { buzz(70); chooseDive(toCanvas(e, false)); return; }
    if (s.phase !== "aim") return;
    if (e.pointerType === "mouse") { lockAim(toCanvas(e)); return; } // mouse: click to lock the aim
    // touch: press and drag to aim, release to lock
    aiming.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.hover = toCanvas(e);
  }

  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!aiming.current) return;
    aiming.current = false;
    if (g.current.phase === "aim") lockAim(toCanvas(e));
  }

  /* ----- menu / controls ----- */

  function startGame(nextMatch = false) {
    ac();
    applyAmbient(true);
    store("ps-team", team.name);
    store("ps-mode2", mode);
    store("ps-diff", diff);
    cfg = DIFFS[diff];
    powerPeriod = cfg.period;
    keeperStyle = KEEPERS[Math.floor(Math.random() * KEEPERS.length)];
    setKeeperLabel(`${keeperStyle.name}: ${keeperStyle.note}`);
    let opp: Team;
    if (mode === "worldcup") {
      if (nextMatch) cup.current.round += 1;
      else cup.current = { round: 0, opps: shuffle(TEAMS.filter((t) => t.name !== team.name)).slice(0, ROUNDS.length) };
      opp = cup.current.opps[cup.current.round];
    } else {
      const others = TEAMS.filter((t) => t.name !== team.name);
      opp = others[Math.floor(Math.random() * others.length)];
    }
    const cpuTeam = awayKit(opp, team);
    const keep = g.current.curve;
    g.current = newGame(mode, cpuTeam);
    g.current.curve = keep;
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setUi("aim");
    syncHud();
    setScreen("game");
  }

  function chooseCurve(c: -1 | 0 | 1) {
    g.current.curve = c;
    setCurve(c);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  // First time: show how to play before the first kick
  function kickOff() {
    if (mode === "online") { setLobby({ phase: "menu" }); return; }
    if (mode === "local") { setPicker({ title: "Player 2: pick your team", current: undefined, onPick: (o) => startLocal(o, 0) }); return; }
    if (load("ps-help") !== "1") { setHelp("start"); return; }
    startGame();
  }

  function closeHelp(start: boolean) {
    store("ps-help", "1");
    setHelp(null);
    if (start) startGame();
  }

  function toggleMusic() {
    if (musicOn && !mute) { setMusicOn(false); store("ps-music", "0"); return; }
    setMusicOn(true);
    store("ps-music", "1");
    if (mute) toggleMute();
  }

  function toggleVib() {
    const next = !vib;
    vibOn = next;
    store("ps-vib", next ? "1" : "0");
    setVib(next);
    if (next) {
      const ok = buzz([150, 100, 300]);
      setVibMsg(ok ? "Vibration on. You should feel a buzz." : "Your phone or browser blocked vibration. Check Android settings: touch and vibration feedback on, battery saver off.");
      window.setTimeout(() => setVibMsg(""), 5000);
    } else setVibMsg("");
  }

  async function install() {
    if (!installEvt) return;
    await installEvt.prompt();
    setInstallEvt(null);
  }

  function toggleMute() {
    const next = !mute;
    muted = next;
    store("ps-mute", next ? "1" : "0");
    setMute(next);
    applyAmbient(screen === "game");
  }

  /* ----- render ----- */

  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const g0 = g.current;
  const inResult = ui === "result" || ui === "done";
  const taken = g0.turn === "you" ? hud.yourHist.length : hud.cpuHist.length;
  const kickLabel =
    versus(mode) ? `Round ${inResult ? taken : taken + 1} · ${mode === "local" ? (g0.turn === "you" ? "Player 1" : "Player 2") : g0.turn === "you" ? "your kick" : "their kick"}`
    : mode === "survival" ? `Shot ${inResult ? taken : taken + 1}`
    : `Shot ${Math.min(hud.yourHist.length + 1, TOTAL_SHOTS)} of ${TOTAL_SHOTS}`;
  const taker = `#${(g0.turn === "you" ? team : g0.cpuTeam).squad[g0.takerIdx].n}`;
  const hint =
    ui === "aim" ? (coarse ? "drag to aim, release to lock" : "click to lock your aim (arrow keys + space also work)")
    : ui === "power" ? (coarse ? "tap to stop the meter in the green" : "click to stop the meter in the green")
    : ui === "save" ? (coarse ? "tap where you think they'll shoot" : "click where you think they'll shoot")
    : ui === "wait" ? (mode === "local" ? "pass the phone" : g0.turn === "you" ? "waiting for your friend's dive..." : "waiting for your friend's shot...")
    : "";
  const dots = (hist: Outcome[]) =>
    Array.from({ length: Math.max(TOTAL_SHOTS, hist.length) }, (_, i) => (
      <span key={i} className={`dot ${hist[i] ? (hist[i] === "goal" ? "hit" : "miss") : ""}`} />
    ));
  const table = mode === "survival" ? scores.survival : null;
  const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const iosHint = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone;
  const cupLine = scores.cup.r < 0
    ? <>No tournament played yet</>
    : <><Cup size={26} /> {scores.cup.t} {scores.cup.t === 1 ? "title" : "titles"} · furthest run: {ROUNDS[scores.cup.r]}</>;

  const scoreTable = (list: Score[]) => (
    <ol className="table">
      {list.length === 0 && <li className="empty">No scores yet</li>}
      {list.map((r, i) => (
        <li key={i}><b>{r.s}</b> <span>{r.t}</span> <em>{r.d}</em></li>
      ))}
    </ol>
  );

  return (
    <main className="game">
      {lobby && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Play a friend" onClick={() => { closeRoom(); setLobby(null); }}>
          <div className="card lobby" onClick={(e) => e.stopPropagation()}>
            <h2 className="sec">Play a Friend</h2>
            {lobby.phase !== "error" && (
              <button className="myteam" onClick={() => setPicker({ title: "Your team", current: team.name, onPick: pickOnlineTeam })}>
                <Flag name={team.name} /> <span>Your team: <b>{team.name}</b></span> <em>Change</em>
              </button>
            )}
            {lobby.phase === "menu" && (
              <>
                <p className="small">Each of you uses your own phone. Pick your team first, then create a room and send your friend the link, or enter the code they send you.</p>
                <button className="restart big" onClick={createRoom}>Create a room</button>
                <div className="joinrow">
                  <input value={joinCode} onChange={(e) => setJoinCode(cleanCode(e.target.value))} placeholder="CODE" maxLength={5} autoCapitalize="characters" autoComplete="off" aria-label="Room code" />
                  <button className="tool" onClick={() => joinFriend(joinCode)}>Join</button>
                </div>
              </>
            )}
            {lobby.phase === "hosting" && (
              <>
                <p className="small">Send this link or code to your friend. The match starts when they join.</p>
                <p className="roomcode">{lobby.code}</p>
                <div className="row">
                  <button className="restart" onClick={() => {
                    const url = `${location.origin}/?room=${lobby.code}`;
                    if (navigator.share) navigator.share({ title: "Penalty Shootout", text: "Play a penalty shootout against me!", url }).catch(() => {});
                    else navigator.clipboard?.writeText(url);
                  }}>Share link</button>
                  <button className="tool" onClick={() => navigator.clipboard?.writeText(lobby.code ?? "")}>Copy code</button>
                </div>
                <p className="small waiting">Waiting for your friend...</p>
              </>
            )}
            {lobby.phase === "joining" && <p className="small waiting">Connecting to room {lobby.code}...</p>}
            {lobby.phase === "error" && (
              <>
                <p className="small">{lobby.msg}</p>
                <button className="restart" onClick={() => setLobby({ phase: "menu" })}>Back</button>
              </>
            )}
            <button className="tool" onClick={() => { closeRoom(); setLobby(null); }}>Cancel</button>
          </div>
        </div>
      )}
      {picker && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={picker.title} onClick={() => setPicker(null)}>
          <div className="card" onClick={(e) => e.stopPropagation()}>
            <h2 className="sec">{picker.title}</h2>
            <div className="teamgrid">
              {TEAMS.map((t) => (
                <button key={t.name} className={`teamopt ${t.name === picker.current ? "on" : ""}`} onClick={() => picker.onPick(t)}>
                  <Flag name={t.name} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
            <button className="tool" onClick={() => setPicker(null)}>Cancel</button>
          </div>
        </div>
      )}
      {help && <HowTo onClose={() => closeHelp(false)} onConfirm={help === "start" ? () => closeHelp(true) : undefined} />}

      {screen === "menu" && (
        <section className="menu">
          <header className="hero">
            <button className="helpbtn" onClick={() => setHelp("menu")}><Icon name="help-circle" size={14} /> How to play</button>
            <button className="musicbtn" onClick={toggleMusic} aria-pressed={musicOn && !mute}><Icon name={musicOn && !mute ? "music" : "volume-x"} size={14} /> {musicOn && !mute ? "Music on" : "Music off"}</button>
            <HeroBall />
            <h1 className="logo">
              <span className="sr">Penalty Shootout</span>
              <svg viewBox="0 0 420 200" overflow="visible" aria-hidden="true">
                <defs>
                  <linearGradient id="logoGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fef08a" /><stop offset=".55" stopColor="#facc15" /><stop offset="1" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                <text className="t1" x="22" y="88" textLength="350" lengthAdjust="spacingAndGlyphs">PENALTY</text>
                <text className="t2" x="22" y="182" textLength="350" lengthAdjust="spacingAndGlyphs">SHOOTOUT</text>
              </svg>
            </h1>
            <p className="tag">Pick a nation. Beat the keeper. <b>Win the shootout.</b></p>
          </header>

          <h2 className="sec">Choose your mode</h2>
          <p className="sub">Swipe, or use the arrows</p>
          <Carousel
            label="Game mode"
            size="lg"
            index={Math.max(0, MODES.findIndex((m) => m.id === mode))}
            onChange={(i) => setMode(MODES[i].id)}
            slides={MODES.map((m) => ({ key: m.id, node: <>{m.icon === "trophy" ? <Cup size={52} /> : <Icon name={m.icon} size={38} />}<b>{m.name}</b><span>{m.desc}</span></> }))}
          />

          <h2 className="sec">Difficulty</h2>
          <Carousel
            label="Difficulty"
            size="df"
            index={(Object.keys(DIFFS) as DiffId[]).indexOf(diff)}
            onChange={(i) => setDiff((Object.keys(DIFFS) as DiffId[])[i])}
            slides={(Object.keys(DIFFS) as DiffId[]).map((d) => ({ key: d, node: <><b>{DIFFS[d].name}</b><span>{DIFFS[d].desc}</span></> }))}
          />

          <h2 className="sec">Pick your team</h2>
          <Carousel
            label="Team"
            size="sm"
            index={Math.max(0, TEAMS.findIndex((t) => t.name === team.name))}
            onChange={(i) => setTeam(TEAMS[i])}
            slides={TEAMS.map((t) => ({
              key: t.name,
              node: (
                <>
                  <span className="stars" aria-label={`${WC_TITLES[t.name] ?? 0} World Cup titles`}>
                    {Array.from({ length: WC_TITLES[t.name] ?? 0 }, (_, i) => <Star key={i} />)}
                  </span>
                  <Flag name={t.name} />
                  <span className="kitrow"><KitPiece t={t} part="shirt" /><KitPiece t={t} part="shorts" /></span>
                  <b className="tname">{t.name}</b>
                </>
              ),
            }))}
          />

          {mode === "local" && <p className="record">Two players, one phone. Take turns shooting and keeping, passing the phone between kicks. Works offline.</p>}
          {mode === "online" && <p className="record">Create a room and send the link to a friend, or enter their 5-character code.</p>}
          {mode !== "shots" && mode !== "online" && mode !== "local" && (
            <>
              <h2 className="sec">{mode === "vs" ? "Your record" : mode === "worldcup" ? "Your World Cup" : "High scores"}</h2>
              {mode === "vs"
                ? <p className="record">{scores.vs.w} {scores.vs.w === 1 ? "win" : "wins"} · {scores.vs.l} {scores.vs.l === 1 ? "loss" : "losses"}</p>
                : mode === "worldcup"
                  ? <p className="record">{cupLine}</p>
                  : scoreTable(scores.survival)}
            </>
          )}

          <div className="cta">
            <button className="kickoff" onClick={kickOff}><span>{mode === "worldcup" ? "Start the World Cup" : mode === "online" ? "Play a friend" : mode === "local" ? "Pick Player 2" : "Kick off"}</span></button>
            {installEvt && <button className="install" onClick={install}><Icon name="download" size={16} /> Install as an app</button>}
            {!installEvt && iosHint && <p className="small">On iPhone: tap Share, then “Add to Home Screen” to install.</p>}
          </div>
          <p className="small foot">Made with React, TypeScript and Vite · works offline once loaded</p>
        </section>
      )}

      <div style={{ display: screen === "game" ? "block" : "none" }}>
        <div className="topbar">
          <button className="tool menubtn" onClick={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }} aria-label="Back to menu"><Icon name="chevron-left" size={16} /> Menu</button>
          <h1 className="minilogo"><span>Penalty</span> <b>Shootout</b></h1>
          <div className="tools">
            <button className="tool sq" onClick={() => setHelp("menu")} aria-label="How to play"><Icon name="help-circle" size={18} /></button>
            {canVibrate && <button className="tool sq" onClick={toggleVib} aria-label={vib ? "Vibration on" : "Vibration off"}><Icon name={vib ? "vibrate" : "vibrate-off"} size={18} /></button>}
            <button className="tool sq" onClick={toggleMute} aria-label={mute ? "Unmute" : "Mute"}><Icon name={mute ? "volume-x" : "volume-2"} size={18} /></button>
          </div>
        </div>
        <div className="hud">
          {mode === "worldcup" && <div className="roundbar"><Cup size={24} /> {ROUNDS[cup.current.round]} · vs {g0.cpuTeam.name}</div>}
          {versus(mode) ? (
            <div className="vs">
              <div className="vsrow"><span className="who">{mode === "local" ? "Player 1" : "You"}</span><b>{hud.you}</b><span className="dots">{dots(hud.yourHist)}</span></div>
              <div className="vsrow"><span className="who">{mode === "worldcup" ? g0.cpuTeam.name : mode === "online" ? "Friend" : mode === "local" ? "Player 2" : "CPU"}</span><b>{hud.cpu}</b><span className="dots">{dots(hud.cpuHist)}</span></div>
            </div>
          ) : mode === "survival" ? (
            <span className="score">Streak: {hud.you} · Best: {scores.survival[0]?.s ?? 0}</span>
          ) : (
            <>
              <span className="score">Score: {hud.you} / {TOTAL_SHOTS}</span>
              <span className="dots">{dots(hud.yourHist)}</span>
            </>
          )}
        </div>

        <div className={`stage ${tip ? "tipping" : ""}`}>
          <canvas
            ref={canvasRef}
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={() => { aiming.current = false; }}
            aria-label="Penalty pitch. Click to aim, then click again to stop the power meter and shoot."
          />
          {pass && (
            <div className="pass" role="dialog" aria-live="polite">
              <h2>{pass.title}</h2>
              <p>{pass.sub}</p>
              <button className="restart big" onClick={pass.go}>{pass.btn}</button>
            </div>
          )}
          {tip && !finish && (
            <div className="tip" aria-hidden="true">
              <span className="ring" />
              <p>Touch the pitch to aim, then touch again to shoot</p>
            </div>
          )}
          {banner && <div className={`banner ${banner.tone}`}>{banner.text}</div>}
          {finish && (
            <div className={`overlay ${finish.trophy ? "champ" : ""}`}>
              {finish.trophy && <Celebration team={team} />}
              <h2>{finish.title}</h2>
              <p>{finish.detail}</p>
              {finish.newBest && <p className="best">New high score!</p>}
              {mode === "online" && rematch === "them" && <p className="best">Your friend wants a rematch!</p>}
              {table && scoreTable(table)}
              {mode === "vs" && <p className="record">{scores.vs.w} {scores.vs.w === 1 ? "win" : "wins"} · {scores.vs.l} {scores.vs.l === 1 ? "loss" : "losses"}</p>}
              <div className="row">
                {finish.next
                  ? <button className="restart" onClick={() => startGame(true)}>{finish.next} <Icon name="arrow-right" size={18} /></button>
                  : mode === "local"
                    ? (
                      <>
                        <button className="restart" onClick={() => startLocal(local.current.opp ?? TEAMS[1], local.current.round + 1)}>Rematch</button>
                        <button className="tool" onClick={changeLocalTeams}>Change teams</button>
                      </>
                    )
                  : mode === "online"
                    ? finish.title !== "Friend left" && (
                      <>
                        <button className="restart" disabled={rematch === "me"} onClick={askRematch}>{rematch === "me" ? "Waiting for friend..." : rematch === "them" ? "Accept rematch" : "Rematch"}</button>
                        <button className="tool" onClick={() => setPicker({ title: "Change team", current: team.name, onPick: pickOnlineTeam })}>Change team</button>
                      </>
                    )
                    : <button className="restart" onClick={() => startGame()}>{mode === "worldcup" ? "New tournament" : "Play again"}</button>}
                <button className="tool" onClick={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }}>Menu</button>
              </div>
            </div>
          )}
        </div>

        <div className="curve" role="group" aria-label="Shot curve">
          {([-1, 0, 1] as const).map((c) => (
            <button key={c} className={curve === c ? "on" : ""} onClick={() => chooseCurve(c)}>
              {c === -1 ? <><Icon name="corner-up-left" size={16} /> Swerve left</> : c === 1 ? <>Swerve right <Icon name="corner-up-right" size={16} /></> : "Straight"}
            </button>
          ))}
        </div>

        {vibMsg && <p className="vibmsg" role="status">{vibMsg}</p>}
        <p className="hint">{!finish ? `${kickLabel} (${taker})${hint ? `: ${hint}` : ""}` : ""}</p>

        {keeperLabel && versus(mode) && <p className="keepertype"><Icon name="shield" size={14} /> Keeper: {keeperLabel}</p>}
        <p className="tipline"><Icon name="zap" size={14} /> {TIPS[hud.yourHist.length % TIPS.length]}</p>
      </div>
    </main>
  );
}
