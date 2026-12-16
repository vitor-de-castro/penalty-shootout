import type { Player, Team } from "./types";

// Takers come off the bench in this order: #10 first, then 7, 9, 8, 11, 6...
// Second group (from the 7th kick): defenders and midfielders, and last of all the goalkeeper, #1
export const NUMBERS = [10, 7, 9, 8, 11, 6, 17, 14, 20, 18, 5, 1];
export const GK_IDX = 11;
export const SK = { fair: "#ffdbac", light: "#f1c27d", tan: "#e0ac69", olive: "#d09a62", asian: "#f0cfa0", arab: "#c9915c", latino: "#b9803f", brown: "#8d5524", dark: "#6b4220" };
export const HAIR = { black: "#14100c", dark: "#2b1b12", brown: "#4a2c17", chestnut: "#7c3f1d", blond: "#d6a84f", ginger: "#b5532a" };
export type Look = [string, string, Player["style"], string, number]; // skin, hair, style, boots, height
export const BOOTS = ["#111827", "#f97316", "#e5e7eb", "#2563eb", "#22c55e", "#facc15"];
export const isDark = (skin: string) => skin === SK.dark || skin === SK.brown;
// the second group of takers looks different from the first, but fits the same team
export function variant(l: Look, i: number, allowDark: boolean): Look {
  let [skin, , style, , h] = l;
  if (!allowDark && isDark(skin)) { skin = SK.light; if (style === "afro") style = "short"; }
  const dark = isDark(skin);
  const pale = skin === SK.fair || skin === SK.light;
  const hairs = dark ? [HAIR.black] : pale ? [HAIR.blond, HAIR.brown, HAIR.chestnut, HAIR.ginger, HAIR.dark] : [HAIR.black, HAIR.dark];
  const styles: Player["style"][] = dark ? ["short", "buzz", "bald"] : ["short", "buzz", "long", "short", "bald"];
  return [skin, hairs[(i + 1) % hairs.length], styles[(i + 2) % styles.length], BOOTS[(i + 3) % BOOTS.length], h + ((i % 3) - 1) * 0.03];
}
export const squad = (looks: Look[]): Player[] => {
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
export const SQUADS: Record<string, Player[]> = {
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
export const TEAMS_RAW: Team[] = [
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
export const WC_TITLES: Record<string, number> = { Brazil: 5, Germany: 4, Italy: 4, Argentina: 3, France: 2, Spain: 2, Uruguay: 2, England: 1 };
export const TEAMS: Team[] = [...TEAMS_RAW].sort((a, b) => (WC_TITLES[b.name] ?? 0) - (WC_TITLES[a.name] ?? 0));

/* ---------- kits that never clash ---------- */

export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const colourDist = (a: string, b: string) => {
  const p = rgb(a), q = rgb(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
export const KEEPER_COLOURS = ["#f97316", "#7c3aed", "#ec4899", "#eab308", "#06b6d4", "#111827"];

// The keeper wears the first colour that is clearly different from the shooter's kit
export const keeperMemo = new Map<string, string>();
/** A readable number colour for a shirt: white on dark kits (black, deep purple), dark on light ones. */
export const numberOn = (shirt: string) => {
  const [r, g, b] = rgb(shirt);
  return 0.299 * r + 0.587 * g + 0.114 * b < 120 ? "#f8fafc" : "#111827";
};

/**
 * A random goalkeeper kit that is clearly different from the shooter's kit, skipping the colours in
 * `avoid` (the keepers of the last round, so each round looks different) when there is a choice.
 */
export function pickKeeperKit(def: Team, att: Team, avoid: string[] = [], rnd: () => number = Math.random): string {
  const score = (c: string) => Math.min(colourDist(c, att.shirt), colourDist(c, att.stripe ?? att.check ?? att.shirt), colourDist(c, att.shorts) + 40);
  const clear = [def.keeper, ...KEEPER_COLOURS].filter((c, i, all) => all.indexOf(c) === i && score(c) >= 115);
  const fresh = clear.filter((c) => !avoid.includes(c));
  const pool = fresh.length ? fresh : clear;
  return pool.length ? pool[Math.floor(rnd() * pool.length)] : keeperKit(def, att);
}

export function keeperKit(def: Team, att: Team): string {
  const key = `${def.name}|${att.name}|${att.shirt}`;
  const hit = keeperMemo.get(key);
  if (hit) return hit;
  const score = (c: string) => Math.min(colourDist(c, att.shirt), colourDist(c, att.stripe ?? att.check ?? att.shirt), colourDist(c, att.shorts) + 40);
  const options = [def.keeper, ...KEEPER_COLOURS];
  const best = options.find((c) => score(c) >= 115) ?? options.reduce((a, b) => (score(b) > score(a) ? b : a));
  keeperMemo.set(key, best);
  return best;
}

// Each nation's classic second kit (used when the usual one clashes with the opponent's)
const CLASSIC_AWAY: Record<string, Partial<Team>> = {
  Brazil: { shirt: "#1d4ed8", shorts: "#f8fafc", socks: "#1d4ed8", num: "#f8fafc" },       // the blue and white
  Germany: { shirt: "#15803d", shorts: "#f8fafc", socks: "#15803d", num: "#f8fafc" },      // green
  Portugal: { shirt: "#f8fafc", shorts: "#1e3a8a", socks: "#f8fafc", num: "#1e3a8a" },     // white, blue shorts
  France: { shirt: "#f8fafc", shorts: "#1e3a8a", socks: "#f8fafc", num: "#1e3a8a" },
  Argentina: { shirt: "#1e3a8a", shorts: "#1e3a8a", socks: "#1e3a8a", num: "#7dd3fc" },
  England: { shirt: "#dc2626", shorts: "#f8fafc", socks: "#dc2626", num: "#f8fafc" },
  Netherlands: { shirt: "#1d4ed8", shorts: "#1d4ed8", socks: "#1d4ed8", num: "#f97316" },
  Spain: { shirt: "#f8fafc", shorts: "#1e3a8a", socks: "#f8fafc", num: "#dc2626" },
  Italy: { shirt: "#f8fafc", shorts: "#f8fafc", socks: "#f8fafc", num: "#1d4ed8" },
  Japan: { shirt: "#f8fafc", shorts: "#1e3a8a", socks: "#f8fafc", num: "#1e3a8a" },
  Morocco: { shirt: "#f8fafc", shorts: "#15803d", socks: "#f8fafc", num: "#c1272d" },
  Mexico: { shirt: "#f8fafc", shorts: "#15803d", socks: "#f8fafc", num: "#15803d" },
  Senegal: { shirt: "#15803d", shorts: "#15803d", socks: "#15803d", num: "#facc15" },
  Uruguay: { shirt: "#f8fafc", shorts: "#111827", socks: "#111827", num: "#60b5e8" },
  Croatia: { shirt: "#1e3a8a", shorts: "#1e3a8a", socks: "#1e3a8a", num: "#f8fafc" },
  Colombia: { shirt: "#1d4ed8", shorts: "#1e3a8a", socks: "#1d4ed8", num: "#facc15" },
};

// If two outfield shirts look alike, the computer team plays in an away kit: its classic one if that
// is clearly different, otherwise plain white or black
export function awayKit(t: Team, vs: Team): Team {
  const clash = (shirt: string) => Math.min(colourDist(shirt, vs.shirt), colourDist(shirt, vs.stripe ?? vs.check ?? vs.shirt));
  if (clash(t.shirt) >= 105) return t;
  const plain = { stripe: undefined, check: undefined } as const;
  const away: Team[] = [
    ...(CLASSIC_AWAY[t.name] ? [{ ...t, ...plain, ...CLASSIC_AWAY[t.name] } as Team] : []),
    { ...t, ...plain, shirt: "#f8fafc", shorts: t.shirt, socks: t.shirt, num: "#111827" },
    { ...t, ...plain, shirt: "#111827", shorts: "#f8fafc", socks: "#111827", num: "#f8fafc" },
  ];
  return away.find((a) => clash(a.shirt) >= 130) ?? away.reduce((a, b) => (clash(b.shirt) > clash(a.shirt) ? b : a));
}

/** Goalkeepers get a different hair colour and cut every match (the same on both phones online). */
export type KeeperStyle = "short" | "buzz" | "long" | "bald" | "quiff";
const hairMemo = new Map<string, { hair: string; style: KeeperStyle }>();
export function keeperHair(team: string, color: string, skin: string): { hair: string; style: KeeperStyle } {
  const key = `${team}|${color}|${skin}`;
  const hit = hairMemo.get(key);
  if (hit) return hit;
  const rnd = seededRandom(`${team}|${color}|hair`);
  const hairs = isDark(skin) ? [HAIR.black] : skin === SK.fair || skin === SK.light ? Object.values(HAIR) : [HAIR.black, HAIR.dark, HAIR.brown];
  const styles: KeeperStyle[] = ["short", "buzz", "long", "bald", "quiff"];
  const look = { hair: hairs[Math.floor(rnd() * hairs.length)], style: styles[Math.floor(rnd() * styles.length)] };
  hairMemo.set(key, look);
  return look;
}

/** A small seeded random generator, so both phones of an online match make the same "random" choices. */
export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
