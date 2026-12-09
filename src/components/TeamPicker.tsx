import { TEAMS } from "../game/teams";
import type { Team } from "../game/types";
import { t, teamName } from "../i18n";
import { Flag } from "./TeamParts";

interface Props {
  title: string;
  current?: string;
  onPick: (t: Team) => void;
  onClose: () => void;
}

// A modal grid of all the teams
export function TeamPicker({ title, current, onPick, onClose }: Props) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">{title}</h2>
        <div className="teamgrid">
          {TEAMS.map((tm) => (
            <button key={tm.name} className={`teamopt ${tm.name === current ? "on" : ""}`} onClick={() => onPick(tm)}>
              <Flag name={tm.name} />
              <span>{teamName(tm.name)}</span>
            </button>
          ))}
        </div>
        <button className="tool" onClick={onClose}>{t("cancel")}</button>
      </div>
    </div>
  );
}
