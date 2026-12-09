import { useSyncExternalStore } from "react";

import { load, store } from "../game/storage";
import { en, type Key } from "./en";
import { fr } from "./fr";
import { pt } from "./pt";

export type Lang = "en" | "fr" | "pt";
export const LANGS: { id: Lang; label: string; name: string }[] = [
  { id: "en", label: "EN", name: "English" },
  { id: "fr", label: "FR", name: "Français" },
  { id: "pt", label: "PT", name: "Português" },
];
const TABLES: Record<Lang, Record<Key, string>> = { en, fr, pt };

// First visit: use the phone's language if we have it, otherwise English
function detect(): Lang {
  const saved = load("ps-lang");
  if (saved === "en" || saved === "fr" || saved === "pt") return saved;
  const nav = typeof navigator !== "undefined" ? (navigator.languages?.[0] ?? navigator.language ?? "en") : "en";
  const code = nav.slice(0, 2).toLowerCase();
  return code === "fr" || code === "pt" ? code : "en";
}

let current: Lang = detect();
const listeners = new Set<() => void>();
if (typeof document !== "undefined") document.documentElement.lang = current;

export function setLang(l: Lang) {
  if (l === current) return;
  current = l;
  store("ps-lang", l);
  if (typeof document !== "undefined") document.documentElement.lang = l;
  listeners.forEach((fn) => fn());
}

export const getLang = () => current;

/** Translate a key, filling {placeholders}. Falls back to English if a key is missing. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  let s = TABLES[current][key] ?? en[key];
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** The country name in the current language (team ids stay English in code and storage). */
export const teamName = (id: string) => (`team.${id}` in en ? t(`team.${id}` as Key) : id);

export const roundName = (i: number) => t(`round.${i}` as Key);
export const tipText = (i: number) => t(`tip.${i}` as Key);

/** Re-renders the component when the language changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    () => current,
  );
}

/** "3 wins · 1 loss" in the current language. */
export const recordLine = (w: number, l: number) =>
  `${w} ${t(w === 1 ? "winOne" : "winMany")} · ${l} ${t(l === 1 ? "lossOne" : "lossMany")}`;

export type { Key };
