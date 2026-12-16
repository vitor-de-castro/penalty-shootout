
export type Mode = "shots" | "survival" | "vs" | "worldcup" | "online" | "local";
export type DiffId = "easy" | "normal" | "hard";
export interface InstallEvent extends Event { prompt: () => Promise<void> }
export type Phase = "aim" | "power" | "save" | "wait" | "runup" | "flight" | "result" | "done";
export type Outcome = "goal" | "saved" | "missed" | "post" | "bar";
export type Point = { x: number; y: number };

export interface Team { squad: Player[]; name: string; shirt: string; shorts: string; socks: string; num: string; keeper: string; stripe?: string; check?: string }
export type DiveKind = "low" | "high" | "jump" | "stay";
export interface Dive { x: number; y: number; rot: number; wide: boolean; kind: DiveKind }
export interface Player { n: number; skin: string; hair: string; style: "short" | "long" | "afro" | "buzz" | "bald"; boots: string; h: number }
export interface Particle { x: number; y: number; vx: number; vy: number; rot: number; vr: number; c: string; life: number }
export interface Score { s: number; t: string; d: string }
export interface Scores { shots: Score[]; survival: Score[]; vs: { w: number; l: number }; cup: { t: number; r: number } }
export interface Hud { you: number; cpu: number; yourHist: Outcome[]; cpuHist: Outcome[] }
export interface Banner { text: string; tone: "good" | "bad" | "neutral" }
export interface Finish {
  kind: "win" | "lose" | "round" | "champ" | "out" | "score" | "left";
  title: string;
  sub: string;
  win: boolean;
  versus: boolean;           // show both teams and the score
  recap: boolean;            // show the kick-by-kick table
  myTeam: string;            // team ids (English names); display with teamName()
  theirTeam: string;
  youLabel: string;
  themLabel: string;
  you: number;
  cpu: number;
  yourHist: Outcome[];
  cpuHist: Outcome[];
  lastMissIdx: number;       // your last kick that was not a goal, or -1
  stats: string[];
  newBest: boolean;
  next?: string;
  trophy?: boolean;
  shareText: string;
}

export interface Game {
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
  chip: boolean;        // the shot being taken is a Panenka (slow, high, down the middle)
  panenka: boolean;     // the Panenka button is armed for your next kick
  you: number;
  cpu: number;
  yourHist: Outcome[];
  cpuHist: Outcome[];
  cheerT: number;
  cheerPower: number;
  cpuTeam: Team;
  takerIdx: number; // which of PLAYERS is taking the current kick
  myKit: Team | null; // online only: the kit this phone shows for its own team (the guest may wear the away kit)
  gk: { mine: string; theirs: string } | null; // goalkeeper shirt colours for this match, chosen when it is first drawn
  perfect: number;  // your shots stopped right in the green zone
  corners: number;  // your goals in the top corners
}
