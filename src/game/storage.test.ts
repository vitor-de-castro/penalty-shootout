import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { load, loadScores, store } from "./storage";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("storage", () => {
  beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("saves and loads a value", () => {
    store("ps-team", "Brazil");
    expect(load("ps-team")).toBe("Brazil");
  });

  it("returns defaults when nothing is saved", () => {
    expect(loadScores()).toEqual({ shots: [], survival: [], vs: { w: 0, l: 0 }, cup: { t: 0, r: -1 } });
  });

  it("reads saved scores", () => {
    store("ps-hs-survival", JSON.stringify([{ s: 7, t: "France", d: "2026-12-01" }]));
    store("ps-vs", JSON.stringify({ w: 3, l: 2 }));
    store("ps-cup", JSON.stringify({ t: 1, r: 3 }));
    const s = loadScores();
    expect(s.survival[0].s).toBe(7);
    expect(s.vs).toEqual({ w: 3, l: 2 });
    expect(s.cup).toEqual({ t: 1, r: 3 });
  });

  it("ignores corrupted data instead of crashing", () => {
    store("ps-hs-survival", "{not json");
    store("ps-vs", JSON.stringify({ w: "lots" }));
    store("ps-cup", "null");
    const s = loadScores();
    expect(s.survival).toEqual([]);
    expect(s.vs).toEqual({ w: 0, l: 0 });
    expect(s.cup).toEqual({ t: 0, r: -1 });
  });

  it("does not crash when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    });
    expect(load("x")).toBeNull();
    expect(() => store("x", "1")).not.toThrow();
    expect(loadScores().vs).toEqual({ w: 0, l: 0 });
  });
});
