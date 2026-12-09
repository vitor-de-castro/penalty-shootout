import { useState } from "react";

import { TIP_COUNT } from "../game/config";
import type { Finish, Outcome, Score } from "../game/types";
import { recordLine, t, teamName, tipText } from "../i18n";
import { shareResult } from "../share";
import { Celebration } from "./Celebration";
import { Icon } from "./Icon";
import { ScoreTable } from "./ScoreTable";
import { Flag } from "./TeamParts";
import type { Team } from "../game/types";

interface Button { label: string; onClick: () => void; disabled?: boolean }

interface Props {
  f: Finish;
  team: Team;
  record: { w: number; l: number } | null;
  table: Score[] | null;
  rematchNote: string | null;
  primary: (Button & { arrow?: boolean }) | null;
  secondary: Button | null;
  onMenu: () => void;
}

const glyph = (o: Outcome | undefined) => (o === undefined ? "" : o === "goal" ? "✓" : "✕");
const tone = (o: Outcome | undefined) => (o === undefined ? "none" : o === "goal" ? "goal" : o === "saved" ? "saved" : "miss");

function Row({ label, hist, ring }: { label: string; hist: Outcome[]; ring?: number }) {
  const n = Math.max(5, hist.length);
  return (
    <div className="krow">
      <span className="klabel">{label}</span>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`kdot ${tone(hist[i])} ${ring === i ? "ring" : ""}`} aria-hidden="true">{glyph(hist[i])}</span>
      ))}
    </div>
  );
}

// The full-screen result at the end of a match: headline, score, kick-by-kick, a few stats and buttons
export function FinishScreen({ f, team, record, table, rematchNote, primary, secondary, onMenu }: Props) {
  const [msg, setMsg] = useState("");
  const good = f.win || f.kind === "champ" || f.kind === "round" || f.kind === "score";
  const showTip = f.kind === "lose" || f.kind === "out";

  async function share() {
    const r = await shareResult(f);
    if (r === "copied") setMsg(t("linkCopied"));
    else if (r === "saved") setMsg(t("imageSaved"));
    else setMsg("");
    if (r === "copied" || r === "saved") window.setTimeout(() => setMsg(""), 2500);
  }

  return (
    <div className={`finish ${good ? "good" : "bad"} ${f.trophy ? "champ" : ""}`} role="dialog" aria-live="polite" aria-label={f.title}>
      {f.trophy && <Celebration team={team} />}
      <div className="fin-body">
        {f.kind !== "left" && <p className="fulltime">{t("fullTime")}</p>}
        <h2 className="fin-title">{f.title}</h2>
        <p className="fin-sub">{f.sub}</p>

        {f.kind !== "left" && (f.versus ? (
          <div className="fin-score">
            <div className="side"><Flag name={f.myTeam} /><b>{teamName(f.myTeam)}</b><em>{f.youLabel}</em></div>
            <div className="num">{f.you}<i>-</i>{f.cpu}</div>
            <div className="side"><Flag name={f.theirTeam} /><b>{teamName(f.theirTeam)}</b><em>{f.themLabel}</em></div>
          </div>
        ) : (
          <div className="fin-score solo">
            <div className="side"><Flag name={f.myTeam} /><b>{teamName(f.myTeam)}</b></div>
            <div className="num">{f.you}</div>
          </div>
        ))}

        {f.newBest && <p className="best">{t("newBest")}</p>}
        {rematchNote && <p className="best">{rematchNote}</p>}

        {f.recap && f.yourHist.length > 0 && f.yourHist.length <= 12 && (
          <div className="kicks">
            <p className="kh">{t("kickByKick")}</p>
            <Row label={f.versus ? f.youLabel : t("cardMe")} hist={f.yourHist} ring={f.versus && !f.win ? f.lastMissIdx : undefined} />
            {f.versus && <Row label={f.themLabel} hist={f.cpuHist} />}
            <p className="legend"><i className="goal" />{t("legGoal")} <i className="saved" />{t("legSaved")} <i className="miss" />{t("legMissed")}</p>
          </div>
        )}

        {f.stats.length > 0 && <div className="chips">{f.stats.map((s) => <span key={s} className="chip">{s}</span>)}</div>}
        {showTip && <div className="chips"><span className="chip note">{t("tipLbl")} {tipText((f.you + f.cpu) % TIP_COUNT)}</span></div>}
        {record && <p className="record">{t("recordVs")} {recordLine(record.w, record.l)}</p>}
        {table && <ScoreTable list={table} />}
      </div>

      <div className="fin-actions">
        {primary && (
          <button className={`restart big ${good ? "" : "alt"}`} disabled={primary.disabled} onClick={primary.onClick}>
            {primary.label} {primary.arrow && <Icon name="arrow-right" size={18} />}
          </button>
        )}
        <div className="row">
          {f.kind !== "left" && <button className="tool" onClick={share}><Icon name="share" size={16} /> {t("shareResult")}</button>}
          {secondary && <button className="tool" onClick={secondary.onClick}>{secondary.label}</button>}
          <button className="tool" onClick={onMenu}><Icon name="chevron-left" size={16} /> {t("menu")}</button>
        </div>
        <p className="sharemsg" role="status">{msg}</p>
      </div>
    </div>
  );
}
