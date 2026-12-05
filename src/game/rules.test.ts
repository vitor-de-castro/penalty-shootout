import { describe, expect, it } from "vitest";
import { isShootoutOver, takerIndex, type Tally } from "./rules";
import type { Outcome } from "./types";

const G: Outcome = "goal";
const M: Outcome = "missed";
const S: Outcome = "saved";

/** Build a tally from two kick histories. */
function tally(you: Outcome[], cpu: Outcome[], mode: Tally["mode"] = "vs"): Tally {
  const goals = (h: Outcome[]) => h.filter((o) => o === "goal").length;
  const last = you.length > cpu.length ? you[you.length - 1] : cpu[cpu.length - 1];
  return { mode, yourHist: you, cpuHist: cpu, you: goals(you), cpu: goals(cpu), outcome: last ?? G };
}

describe("practice mode", () => {
  it("lasts exactly five kicks", () => {
    expect(isShootoutOver(tally([G, M, G, G], [], "shots"))).toBe(false);
    expect(isShootoutOver(tally([G, M, G, G, M], [], "shots"))).toBe(true);
  });
});

describe("survival mode", () => {
  it("ends on the first kick that is not a goal", () => {
    expect(isShootoutOver(tally([G, G, G], [], "survival"))).toBe(false);
    expect(isShootoutOver(tally([G, G, S], [], "survival"))).toBe(true);
    expect(isShootoutOver(tally([M], [], "survival"))).toBe(true);
  });
});

describe("versus modes", () => {
  it("keeps going while the result is still open", () => {
    expect(isShootoutOver(tally([G], []))).toBe(false);
    expect(isShootoutOver(tally([G], [G]))).toBe(false);
    expect(isShootoutOver(tally([G, G, M], [G, M, G]))).toBe(false);
  });

  it("finishes early when the leader cannot be caught", () => {
    // after 3 kicks each, 3-0 up with only 2 kicks left for the other side
    expect(isShootoutOver(tally([G, G, G], [M, M, M]))).toBe(true);
    // 2-0 after 3 each: the trailing side can still score twice, so it is not over
    expect(isShootoutOver(tally([G, G, M], [M, M, M]))).toBe(false);
  });

  it("finishes early in the computer's favour too", () => {
    expect(isShootoutOver(tally([M, M, M], [G, G, G]))).toBe(true);
  });

  it("counts the kicks each side has left, not just the score", () => {
    // you have kicked 4 times, the computer 3: you lead 4-0, they have 2 kicks left
    expect(isShootoutOver(tally([G, G, G, G], [M, M, M]))).toBe(true);
    // you lead 3-0 but they have only kicked twice, so they still have 3 kicks left: they can level it
    expect(isShootoutOver(tally([G, G, G], [M, M]))).toBe(false);
  });

  it("is decided after five each when the score differs", () => {
    expect(isShootoutOver(tally([G, G, M, G, M], [G, M, G, M, M]))).toBe(true);
  });

  it("goes to sudden death when level after five each", () => {
    expect(isShootoutOver(tally([G, G, M, G, M], [G, M, G, M, G]))).toBe(false);
  });

  it("sudden death ends as soon as one side leads after equal kicks", () => {
    const level5 = { you: [G, G, M, G, M], cpu: [G, M, G, M, G] };
    expect(isShootoutOver(tally([...level5.you, G], [...level5.cpu, M]))).toBe(true);
    expect(isShootoutOver(tally([...level5.you, G], [...level5.cpu, G]))).toBe(false);
    expect(isShootoutOver(tally([...level5.you, M], [...level5.cpu, G]))).toBe(true);
  });

  it("does not end sudden death after the first kick of a pair", () => {
    const level5 = { you: [G, G, M, G, M], cpu: [G, M, G, M, G] };
    expect(isShootoutOver(tally([...level5.you, G], level5.cpu))).toBe(false);
  });

  it("works the same in every versus mode", () => {
    for (const mode of ["vs", "worldcup", "online", "local"] as const) {
      expect(isShootoutOver(tally([G, G, G], [M, M, M], mode))).toBe(true);
      expect(isShootoutOver(tally([G], [G], mode))).toBe(false);
    }
  });
});

describe("takerIndex", () => {
  it("brings the player's takers off the bench in order", () => {
    expect(takerIndex("you", 0, 0)).toBe(0);
    expect(takerIndex("you", 4, 3)).toBe(4);
  });

  it("starts the computer's takers two places along", () => {
    expect(takerIndex("cpu", 1, 0)).toBe(2);
    expect(takerIndex("cpu", 1, 1)).toBe(3);
  });

  it("wraps around the squad of twelve", () => {
    expect(takerIndex("you", 12, 12)).toBe(0);
    expect(takerIndex("you", 13, 12)).toBe(1);
  });
});
