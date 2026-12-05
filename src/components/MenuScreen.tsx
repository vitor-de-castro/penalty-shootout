import { analyticsEnabled } from "../analytics";
import { DIFFS, MODES, ROUNDS } from "../game/config";
import { TEAMS, WC_TITLES } from "../game/teams";
import type { DiffId, Mode, Scores, Team } from "../game/types";
import { Carousel } from "./Carousel";
import { Cup } from "./Cup";
import { HeroBall } from "./HeroBall";
import { Icon } from "./Icon";
import { ScoreTable } from "./ScoreTable";
import { Flag, KitPiece, Star } from "./TeamParts";

interface Props {
  mode: Mode;
  onMode: (m: Mode) => void;
  diff: DiffId;
  onDiff: (d: DiffId) => void;
  team: Team;
  onTeam: (t: Team) => void;
  scores: Scores;
  musicOn: boolean;
  mute: boolean;
  canInstall: boolean;
  iosHint: boolean;
  onHelp: () => void;
  onMusic: () => void;
  onKickOff: () => void;
  onInstall: () => void;
}

// The home screen: logo, mode / difficulty / team pickers, records and the kick-off button
export function MenuScreen({ mode, onMode, diff, onDiff, team, onTeam, scores, musicOn, mute, canInstall, iosHint, onHelp, onMusic, onKickOff, onInstall }: Props) {
  const cupLine = scores.cup.r < 0
    ? <>No tournament played yet</>
    : <><Cup size={26} /> {scores.cup.t} {scores.cup.t === 1 ? "title" : "titles"} · furthest run: {ROUNDS[scores.cup.r]}</>;

  return (
    <section className="menu">
      <header className="hero">
        <button className="helpbtn" onClick={onHelp}><Icon name="help-circle" size={14} /> How to play</button>
        <button className="musicbtn" onClick={onMusic} aria-pressed={musicOn && !mute}><Icon name={musicOn && !mute ? "music" : "volume-x"} size={14} /> {musicOn && !mute ? "Music on" : "Music off"}</button>
        <HeroBall />
        <h1 className="logo">
          <span className="sr">Penalty Shootout</span>
          <svg viewBox="0 0 420 200" overflow="visible" aria-hidden="true">
            <defs>
              <linearGradient id="logoGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fef08a" /><stop offset=".55" stopColor="#facc15" /><stop offset="1" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            <text className="t1" x="22" y="88" textLength="350" lengthAdjust="spacingAndGlyphs">PENALTY</text>
            <text className="t2" x="22" y="182" textLength="350" lengthAdjust="spacingAndGlyphs">SHOOTOUT</text>
          </svg>
        </h1>
        <p className="tag">Pick a nation. Beat the keeper. <b>Win the shootout.</b></p>
      </header>

      <h2 className="sec">Choose your mode</h2>
      <p className="sub">Swipe, or use the arrows</p>
      <Carousel
        label="Game mode"
        size="lg"
        index={Math.max(0, MODES.findIndex((m) => m.id === mode))}
        onChange={(i) => onMode(MODES[i].id)}
        slides={MODES.map((m) => ({ key: m.id, node: <>{m.icon === "trophy" ? <Cup size={52} /> : <Icon name={m.icon} size={38} />}<b>{m.name}</b><span>{m.desc}</span></> }))}
      />

      <h2 className="sec">Difficulty</h2>
      <Carousel
        label="Difficulty"
        size="df"
        index={(Object.keys(DIFFS) as DiffId[]).indexOf(diff)}
        onChange={(i) => onDiff((Object.keys(DIFFS) as DiffId[])[i])}
        slides={(Object.keys(DIFFS) as DiffId[]).map((d) => ({ key: d, node: <><b>{DIFFS[d].name}</b><span>{DIFFS[d].desc}</span></> }))}
      />

      <h2 className="sec">Pick your team</h2>
      <Carousel
        label="Team"
        size="sm"
        index={Math.max(0, TEAMS.findIndex((t) => t.name === team.name))}
        onChange={(i) => onTeam(TEAMS[i])}
        slides={TEAMS.map((t) => ({
          key: t.name,
          node: (
            <>
              <span className="stars" aria-label={`${WC_TITLES[t.name] ?? 0} World Cup titles`}>
                {Array.from({ length: WC_TITLES[t.name] ?? 0 }, (_, i) => <Star key={i} />)}
              </span>
              <Flag name={t.name} />
              <span className="kitrow"><KitPiece t={t} part="shirt" /><KitPiece t={t} part="shorts" /></span>
              <b className="tname">{t.name}</b>
            </>
          ),
        }))}
      />

      {mode === "local" && <p className="record">Two players, one phone. Take turns shooting and keeping, passing the phone between kicks. Works offline.</p>}
      {mode === "online" && <p className="record">Create a room and send the link to a friend, or enter their 5-character code.</p>}
      {mode !== "shots" && mode !== "online" && mode !== "local" && (
        <>
          <h2 className="sec">{mode === "vs" ? "Your record" : mode === "worldcup" ? "Your World Cup" : "High scores"}</h2>
          {mode === "vs"
            ? <p className="record">{scores.vs.w} {scores.vs.w === 1 ? "win" : "wins"} · {scores.vs.l} {scores.vs.l === 1 ? "loss" : "losses"}</p>
            : mode === "worldcup"
              ? <p className="record">{cupLine}</p>
              : <ScoreTable list={scores.survival} />}
        </>
      )}

      <div className="cta">
        <button className="kickoff" onClick={onKickOff}><span>{mode === "worldcup" ? "Start the World Cup" : mode === "online" ? "Play a friend" : mode === "local" ? "Pick Player 2" : "Kick off"}</span></button>
        {canInstall && <button className="install" onClick={onInstall}><Icon name="download" size={16} /> Install as an app</button>}
        {!canInstall && iosHint && <p className="small">On iPhone: tap Share, then “Add to Home Screen” to install.</p>}
      </div>
      <p className="small foot">Made with React, TypeScript and Vite · works offline once loaded</p>
      {analyticsEnabled && <p className="small foot">Anonymous visit counts, no cookies.</p>}
    </section>
  );
}
