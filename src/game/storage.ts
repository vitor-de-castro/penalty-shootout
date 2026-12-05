import type { Score, Scores } from "./types";

/* ---------- storage ---------- */

export function load(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function store(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}
export function loadScores(): Scores {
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
