import { describe, expect, it } from "vitest";
import { DIVES } from "./config";
import { DIVE_DELAY, DIVE_MS } from "./constants";
import { diveProgress, keeperPose, nearestDive, newGame, powerAt, versus } from "./engine";
import { TEAMS } from "./teams";

describe("versus()", () => {
  it("is true for the modes that have an opponent", () => {
    for (const m of ["vs", "worldcup", "online", "local"] as const) expect(versus(m)).toBe(true);
  });
  it("is false for practice and survival", () => {
    expect(versus("shots")).toBe(false);
    expect(versus("survival")).toBe(false);
  });
});

describe("power meter", () => {
  it("starts at zero, peaks at one and comes back down", () => {
    // default period is 780 ms for 0 -> 1
    expect(powerAt(1000, 1000)).toBeCloseTo(0);
    expect(powerAt(1000 + 780, 1000)).toBeCloseTo(1);
    expect(powerAt(1000 + 780 * 2, 1000)).toBeCloseTo(0);
  });
  it("always stays between zero and one", () => {
    for (let ms = 0; ms < 10000; ms += 137) {
      const p = powerAt(ms, 0);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});

describe("keeper dive", () => {
  it("does not move before the reaction delay", () => {
    expect(diveProgress(0)).toBe(0);
    expect(diveProgress(DIVE_DELAY)).toBe(0);
  });
  it("is complete after the dive time", () => {
    expect(diveProgress(DIVE_DELAY + DIVE_MS)).toBe(1);
    expect(diveProgress(5000)).toBe(1);
  });
  it("ends at the chosen dive position", () => {
    for (const d of DIVES) {
      const end = keeperPose(d, 1);
      expect(end.x).toBeCloseTo(d.x);
      expect(end.y).toBeCloseTo(d.y);
    }
  });
  it("starts at the centre of the goal", () => {
    const start = keeperPose(DIVES[0], 0);
    expect(start.x).toBe(400);
  });
  it("picks the nearest dive option for a click", () => {
    expect(nearestDive({ x: 260, y: 220 })).toBe(DIVES[0]); // low left
    expect(nearestDive({ x: 540, y: 160 })).toBe(DIVES[5]); // high right
    expect(nearestDive({ x: 400, y: 190 })).toBe(DIVES[2]); // stay
  });
});

describe("newGame()", () => {
  it("starts clean, with the player to shoot first", () => {
    const g = newGame("vs", TEAMS[1]);
    expect(g.mode).toBe("vs");
    expect(g.phase).toBe("aim");
    expect(g.turn).toBe("you");
    expect(g.you + g.cpu).toBe(0);
    expect(g.yourHist).toEqual([]);
    expect(g.cpuTeam).toBe(TEAMS[1]);
  });
});
