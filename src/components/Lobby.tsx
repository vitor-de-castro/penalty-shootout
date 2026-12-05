import type { Team } from "../game/types";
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
    <div className="modal" role="dialog" aria-modal="true" aria-label="Play a friend" onClick={onClose}>
      <div className="card lobby" onClick={(e) => e.stopPropagation()}>
        <h2 className="sec">Play a Friend</h2>
        {lobby.phase !== "error" && (
          <button className="myteam" onClick={onChangeTeam}>
            <Flag name={team.name} /> <span>Your team: <b>{team.name}</b></span> <em>Change</em>
          </button>
        )}
        {lobby.phase === "menu" && (
          <>
            <p className="small">Each of you uses your own phone. Pick your team first, then create a room and send your friend the link, or enter the code they send you.</p>
            <button className="restart big" onClick={onCreate}>Create a room</button>
            <div className="joinrow">
              <input value={joinCode} onChange={(e) => onJoinCode(cleanCode(e.target.value))} placeholder="CODE" maxLength={5} autoCapitalize="characters" autoComplete="off" aria-label="Room code" />
              <button className="tool" onClick={() => onJoin(joinCode)}>Join</button>
            </div>
          </>
        )}
        {lobby.phase === "hosting" && (
          <>
            <p className="small">Send this link or code to your friend. The match starts when they join.</p>
            <p className="roomcode">{lobby.code}</p>
            <div className="row">
              <button className="restart" onClick={() => {
                const url = `${location.origin}/?room=${lobby.code}`;
                if (navigator.share) navigator.share({ title: "Penalty Shootout", text: "Play a penalty shootout against me!", url }).catch(() => {});
                else navigator.clipboard?.writeText(url);
              }}>Share link</button>
              <button className="tool" onClick={() => navigator.clipboard?.writeText(lobby.code ?? "")}>Copy code</button>
            </div>
            <p className="small waiting">Waiting for your friend...</p>
          </>
        )}
        {lobby.phase === "joining" && <p className="small waiting">Connecting to room {lobby.code}...</p>}
        {lobby.phase === "error" && (
          <>
            <p className="small">{lobby.msg}</p>
            <button className="restart" onClick={onBack}>Back</button>
          </>
        )}
        <button className="tool" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
