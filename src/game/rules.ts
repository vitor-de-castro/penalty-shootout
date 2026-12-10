import { TOTAL_SHOTS } from "./constants";
import { NUMBERS } from "./teams";
import type { Mode, Outcome } from "./types";

/** What the rules need to know about a shootout in progress. */
export interface Tally {
  mode: Mode;
  you: number;
  cpu: number;
  yourHist: Outcome[];
  cpuHist: Outcome[];
  /** Outcome of the kick that was just taken. */
  outcome: Outcome;
}

/**
 * Is the shootout decided, after the kick that was just taken?
 * - Practice: five kicks, then it is over.
 * - Survival: the first kick that is not a goal ends the run.
 * - Versus modes: over once one side can no longer be caught within the five
 *   regulation kicks, or after five each if the score differs. If still level,
 *   it goes to sudden death (one kick each until someone leads).
 */
export function isShootoutOver(s: Tally): boolean {
  if (s.mode === "shots") return s.yourHist.length >= TOTAL_SHOTS;
  if (s.mode === "survival") return s.outcome !== "goal";

  const you = s.yourHist.length;
  const cpu = s.cpuHist.length;
  // Both sides have taken the same number of kicks and at least five each
  if (you === cpu && you >= TOTAL_SHOTS && s.you !== s.cpu) return true;
  // Decided early: the trailing side cannot catch up with the kicks it has left
  if (Math.max(you, cpu) <= TOTAL_SHOTS) {
    const youLeft = TOTAL_SHOTS - you;
    const cpuLeft = TOTAL_SHOTS - cpu;
    if (s.you > s.cpu + cpuLeft || s.cpu > s.you + youLeft) return true;
  }
  return false;
}

/** Which player (index into the squad) takes the next kick for that side. */
export function takerIndex(turn: "you" | "cpu", yourKicks: number, cpuKicks: number, youOffset = 0, cpuOffset = 2): number {
  return (turn === "you" ? yourKicks + youOffset : cpuKicks + cpuOffset) % NUMBERS.length;
}
