import { t, teamName } from "../i18n";
import { Icon } from "./Icon";
import { Flag } from "./TeamParts";

export interface PassInfo {
  player: string;        // who gets the phone, e.g. "Player 2"
  role: "shooter" | "keeper";
  team: string;          // that player's team (English id)
  sub: string;           // what the other player should do
  context: string;       // round and score
  handover: boolean;     // true when the phone really changes hands
  go: () => void;
}

// Shown between turns in "Pass the Phone": a solid screen so nobody can peek at the pitch
export function PassScreen({ info }: { info: PassInfo }) {
  const shooter = info.role === "shooter";
  return (
    <div className="passscreen" role="dialog" aria-live="polite" aria-label={`${t("passTo")} ${info.player}`}>
      <p className="pass-context">{info.context}</p>
      {info.handover && (
        <div className="pass-phone" aria-hidden="true">
          <Icon name="smartphone" size={64} />
          <span className="pass-arrows"><Icon name="arrow-right" size={34} /></span>
        </div>
      )}
      <p className="pass-to">{info.handover ? t("passTo") : t("yourTurn")}</p>
      <h2 className="pass-player">{info.player}</h2>
      <div className={`pass-role ${info.role}`}>
        <Flag name={info.team} />
        <span><Icon name={shooter ? "target" : "shield"} size={18} /> {shooter ? t("roleShooter") : t("roleKeeper")}</span>
        <em>{teamName(info.team)}</em>
      </div>
      <p className="pass-sub">{info.sub}</p>
      <button className="restart big" onClick={info.go}>{t("ready")}</button>
    </div>
  );
}
