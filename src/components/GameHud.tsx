import { TOTAL_SHOTS } from "../game/constants";
import { versus } from "../game/engine";
import { roundName, t, teamName } from "../i18n";
import type { Hud, Mode, Outcome, Scores, Team } from "../game/types";
import { Cup } from "./Cup";

const Dots = ({ hist }: { hist: Outcome[] }) => (
  <>
    {Array.from({ length: Math.max(TOTAL_SHOTS, hist.length) }, (_, i) => (
      <span key={i} className={`dot ${hist[i] ? (hist[i] === "goal" ? "hit" : "miss") : ""}`} />
    ))}
  </>
);

interface Props {
  mode: Mode;
  hud: Hud;
  scores: Scores;
  team: Team;
  cpuTeam: Team;
  cupRound: number;
  p1: string;
  p2: string;
  myName: string;
  friendName: string;
}

/** The scoreboard above the pitch: names, goals and one dot per kick. */
export function GameHud({ mode, hud, scores, team, cpuTeam, cupRound, p1, p2, myName, friendName }: Props) {
  return (
    <div className="hud">
      {mode === "worldcup" && <div className="roundbar"><Cup size={24} /> {t("wcRound", { r: roundName(cupRound), t: teamName(cpuTeam.name) })}</div>}
      {versus(mode) ? (
        <div className="vs">
          <div className="vsrow"><span className="who">{mode === "local" ? p1 : mode === "online" ? myName || t("you") : teamName(team.name)}</span><b>{hud.you}</b><span className="dots"><Dots hist={hud.yourHist} /></span></div>
          <div className="vsrow"><span className="who">{mode === "online" ? friendName || t("friend") : mode === "local" ? p2 : teamName(cpuTeam.name)}</span><b>{hud.cpu}</b><span className="dots"><Dots hist={hud.cpuHist} /></span></div>
        </div>
      ) : mode === "survival" ? (
        <span className="score">{t("streakLine", { n: hud.you, b: scores.survival[0]?.s ?? 0 })}</span>
      ) : (
        <>
          <span className="score">{t("scoreLine", { n: hud.you, t: TOTAL_SHOTS })}</span>
          <span className="dots"><Dots hist={hud.yourHist} /></span>
        </>
      )}
    </div>
  );
}
