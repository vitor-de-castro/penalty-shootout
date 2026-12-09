import type { Team } from "../game/types";
import { t, teamName } from "../i18n";
import { cleanCode } from "../online";
import { Flag } from "./TeamParts";

export interface LobbyState { phase: "menu" | "hosting" | "joining" | "error"; code?: string; msg?: string }

interface Props {
  lobby: LobbyState;
  team: Team;
  joinCode: string;
  onJoinCode: (code: string) => void;
  onChangeTeam: () => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onBack: () => void;
  onClose: () => void;
}

// The "Play a Friend" dialog: create a room, share the link, or join with a code
export function Lobby({ lobby, team, joinCode, onJoinCode, onChangeTeam, onCreate, onJoin, onBack, onClose }: Props) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t("lobbyTitle")} onClick={onClose}>
      <div className="card lobby" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">{t("lobbyTitle")}</h2>
        {lobby.phase !== "error" && (
          <button className="myteam" onClick={onChangeTeam}>
            <Flag name={team.name} /> <span>{t("yourTeamLbl")} <b>{teamName(team.name)}</b></span> <em>{t("change")}</em>
          </button>
        )}
        {lobby.phase === "menu" && (
          <>
            <p className="small">{t("lobbyInfo")}</p>
            <button className="restart big" onClick={onCreate}>{t("createRoom")}</button>
            <div className="joinrow">
              <input value={joinCode} onChange={(e) => onJoinCode(cleanCode(e.target.value))} placeholder={t("codePh")} maxLength={5} autoCapitalize="characters" autoComplete="off" aria-label={t("roomCode")} />
              <button className="tool" onClick={() => onJoin(joinCode)}>{t("join")}</button>
            </div>
          </>
        )}
        {lobby.phase === "hosting" && (
          <>
            <p className="small">{t("hostInfo")}</p>
            <p className="roomcode">{lobby.code}</p>
            <div className="row">
              <button className="restart" onClick={() => {
                const url = `${location.origin}/?room=${lobby.code}`;
                if (navigator.share) navigator.share({ title: "Penalty Shootout", text: t("inviteText"), url }).catch(() => {});
                else navigator.clipboard?.writeText(url);
              }}>{t("shareLink")}</button>
              <button className="tool" onClick={() => navigator.clipboard?.writeText(lobby.code ?? "")}>{t("copyCode")}</button>
            </div>
            <p className="small waiting">{t("waiting")}</p>
          </>
        )}
        {lobby.phase === "joining" && <p className="small waiting">{t("connecting", { c: lobby.code ?? "" })}</p>}
        {lobby.phase === "error" && (
          <>
            <p className="small">{lobby.msg}</p>
            <button className="restart" onClick={onBack}>{t("back")}</button>
          </>
        )}
        <button className="tool" onClick={onClose}>{t("cancel")}</button>
      </div>
    </div>
  );
}
