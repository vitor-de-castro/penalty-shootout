import type { Score } from "../game/types";
import { t, teamName } from "../i18n";

export function ScoreTable({ list }: { list: Score[] }) {
  return (
    <ol className="table">
      {list.length === 0 && <li className="empty">{t("noScores")}</li>}
      {list.map((r, i) => (
        <li key={i}><b>{r.s}</b> <span>{teamName(r.t)}</span> <em>{r.d}</em></li>
      ))}
    </ol>
  );
}
