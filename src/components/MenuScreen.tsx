import { analyticsEnabled } from "../analytics";
import { DIFFS, MODES } from "../game/config";
import { TEAMS, WC_TITLES } from "../game/teams";
import type { DiffId, Mode, Scores, Team } from "../game/types";
import { LANGS, getLang, recordLine, roundName, setLang, t, teamName, type Key } from "../i18n";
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
    ? <>{t("noCup")}</>
    : <><Cup size={26} /> {scores.cup.t} {t(scores.cup.t === 1 ? "titleOne" : "titleMany")} · {t("furthest")}: {roundName(scores.cup.r)}</>;

  return (
    <section className="menu">
      <header className="hero">
        <button className="helpbtn" onClick={onHelp}><Icon name="help-circle" size={14} /> {t("howToPlay")}</button>
        <button className="musicbtn" onClick={onMusic} aria-pressed={musicOn && !mute}><Icon name={musicOn && !mute ? "music" : "volume-x"} size={14} /> {musicOn && !mute ? t("musicOn") : t("musicOff")}</button>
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
        <p className="tag">{t("tagA")} <b>{t("tagB")}</b></p>
        <div className="langs" role="group" aria-label={t("language")}>
          {LANGS.map((l) => (
            <button key={l.id} className={getLang() === l.id ? "on" : ""} aria-pressed={getLang() === l.id} lang={l.id} title={l.name} onClick={() => setLang(l.id)}>{l.label}</button>
          ))}
        </div>
      </header>

      <h2 className="sec">{t("chooseMode")}</h2>
      <p className="sub">{t("swipe")}</p>
      <Carousel
        label={t("gameMode")}
        size="lg"
        index={Math.max(0, MODES.findIndex((m) => m.id === mode))}
        onChange={(i) => onMode(MODES[i].id)}
        slides={MODES.map((m) => ({ key: m.id, node: <>{m.icon === "trophy" ? <Cup size={52} /> : <Icon name={m.icon} size={38} />}<b>{t(`mode.${m.id}.name` as Key)}</b><span>{t(`mode.${m.id}.desc` as Key)}</span></> }))}
      />

      <h2 className="sec">{t("difficulty")}</h2>
      <Carousel
        label={t("difficulty")}
        size="df"
        index={(Object.keys(DIFFS) as DiffId[]).indexOf(diff)}
        onChange={(i) => onDiff((Object.keys(DIFFS) as DiffId[])[i])}
        slides={(Object.keys(DIFFS) as DiffId[]).map((d) => ({ key: d, node: <><b>{t(`diff.${d}.name` as Key)}</b><span>{t(`diff.${d}.desc` as Key)}</span></> }))}
      />

      <h2 className="sec">{t("pickTeam")}</h2>
      <Carousel
        label={t("team")}
        size="sm"
        index={Math.max(0, TEAMS.findIndex((x) => x.name === team.name))}
        onChange={(i) => onTeam(TEAMS[i])}
        slides={TEAMS.map((tm) => ({
          key: tm.name,
          node: (
            <>
              <span className="stars" aria-label={t("cupTitlesAria", { n: WC_TITLES[tm.name] ?? 0 })}>
                {Array.from({ length: WC_TITLES[tm.name] ?? 0 }, (_, i) => <Star key={i} />)}
              </span>
              <Flag name={tm.name} />
              <span className="kitrow"><KitPiece t={tm} part="shirt" /><KitPiece t={tm} part="shorts" /></span>
              <b className="tname">{teamName(tm.name)}</b>
            </>
          ),
        }))}
      />

      {mode === "local" && <p className="record">{t("localInfo")}</p>}
      {mode === "online" && <p className="record">{t("onlineInfo")}</p>}
      {mode !== "shots" && mode !== "online" && mode !== "local" && (
        <>
          <h2 className="sec">{mode === "vs" ? t("yourRecord") : mode === "worldcup" ? t("yourWorldCup") : t("highScores")}</h2>
          {mode === "vs"
            ? <p className="record">{recordLine(scores.vs.w, scores.vs.l)}</p>
            : mode === "worldcup"
              ? <p className="record">{cupLine}</p>
              : <ScoreTable list={scores.survival} />}
        </>
      )}

      <div className="cta">
        <button className="kickoff" onClick={onKickOff}><span>{mode === "worldcup" ? t("startWC") : mode === "online" ? t("playFriendBtn") : mode === "local" ? t("pickP2") : t("kickOff")}</span></button>
        {canInstall && <button className="install" onClick={onInstall}><Icon name="download" size={16} /> {t("install")}</button>}
        {!canInstall && iosHint && <p className="small">{t("iosHint")}</p>}
      </div>
      <p className="small foot">{t("made")}</p>
      {analyticsEnabled && <p className="small foot">{t("anon")}</p>}
    </section>
  );
}
