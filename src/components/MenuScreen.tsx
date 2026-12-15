import { useEffect, useRef, useState } from "react";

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

const REDUCED = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

interface Props {
  mode: Mode;
  onMode: (m: Mode) => void;
  diff: DiffId;
  onDiff: (d: DiffId) => void;
  team: Team;
  onTeam: (t: Team) => void;
  oppName: string;
  onOpp: (n: string) => void;
  names: [string, string];
  onNames: (n: [string, string]) => void;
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
export function MenuScreen({ mode, onMode, diff, onDiff, team, onTeam, oppName, onOpp, names, onNames, scores, musicOn, mute, canInstall, iosHint, onHelp, onMusic, onKickOff, onInstall }: Props) {
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  // close the language list on an outside tap or Escape
  useEffect(() => {
    if (!langOpen) return;
    const away = (e: PointerEvent) => { if (!langRef.current?.contains(e.target as Node)) setLangOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setLangOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [langOpen]);

  const cupLine = scores.cup.r < 0
    ? <>{t("noCup")}</>
    : <><Cup size={26} /> {scores.cup.t} {t(scores.cup.t === 1 ? "titleOne" : "titleMany")} · {t("furthest")}: {roundName(scores.cup.r)}</>;

  return (
    <section className="menu">
      <header className="hero">
        <div className="herotools">
          <button className="helpbtn" onClick={onHelp}><Icon name="help-circle" size={14} /> {t("howToPlay")}</button>
          <div className="langmenu" ref={langRef}>
            <button className="langbtn" onClick={() => setLangOpen((o) => !o)} aria-haspopup="menu" aria-expanded={langOpen} aria-label={t("language")}>
              <Icon name="globe" size={14} /> {getLang().toUpperCase()}
            </button>
            {langOpen && (
              <div className="langlist" role="menu">
                {LANGS.map((l) => (
                  <button key={l.id} role="menuitemradio" aria-checked={getLang() === l.id} lang={l.id} className={getLang() === l.id ? "on" : ""}
                    onClick={() => { setLang(l.id); setLangOpen(false); }}>
                    <span>{l.name}</span>{getLang() === l.id && <Icon name="check" size={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <button className="musicbtn" onClick={onMusic} aria-pressed={musicOn && !mute} aria-label={musicOn && !mute ? t("musicOn") : t("musicOff")} title={musicOn && !mute ? t("musicOn") : t("musicOff")}><Icon name={musicOn && !mute ? "music" : "volume-x"} size={14} /> {t("music")}</button>
        <HeroBall />
        <h1 className="logo">
          <span className="sr">Penalty Shootout</span>
          <svg viewBox="0 0 420 200" overflow="visible" aria-hidden="true">
            <defs>
              <linearGradient id="logoGold" x1="0" y1="0" x2="0" y2="1" spreadMethod="repeat">
                <stop offset="0" stopColor="#fef08a" /><stop offset=".25" stopColor="#facc15" /><stop offset=".5" stopColor="#f59e0b" /><stop offset=".75" stopColor="#facc15" /><stop offset="1" stopColor="#fef08a" />
                {!REDUCED && <animateTransform attributeName="gradientTransform" type="translate" values="0 0;0 .5;0 0" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" dur="5s" repeatCount="indefinite" />}
              </linearGradient>
            </defs>
            <text className="t1" x="22" y="88" textLength="350" lengthAdjust="spacingAndGlyphs">PENALTY</text>
            <text className="t2" x="22" y="182" textLength="350" lengthAdjust="spacingAndGlyphs">SHOOTOUT</text>
          </svg>
        </h1>
        <p className="tag">{t("tagA")} <b>{t("tagB")}</b></p>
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

      {(mode === "vs" || mode === "survival" || mode === "shots") && (() => {
        const others = TEAMS.filter((x) => x.name !== team.name);
        const idx = Math.max(0, others.findIndex((x) => x.name === oppName) + 1); // 0 = random
        return (
          <>
            <h2 className="sec">{t("oppTitle")}</h2>
            <Carousel
              label={t("oppTitle")}
              size="sm"
              index={idx}
              onChange={(i) => onOpp(i === 0 ? "" : others[i - 1].name)}
              slides={[
                { key: "random", node: <><span className="stars" /><svg className="randq" viewBox="0 0 92 69" aria-hidden="true"><rect x="1.5" y="1.5" width="89" height="66" rx="6" /><text x="46" y="35" textAnchor="middle" dominantBaseline="central">?</text></svg><svg className="kitrow randkit" viewBox="0 0 96 38" aria-hidden="true"><path d="M14 1 L22 7 L30 1 L43 9 L38 19 L33 16 L33 37 L11 37 L11 16 L6 19 L1 9 Z" /><g transform="translate(52 0)"><path d="M5 1 H39 L43 37 H25.5 L22 20 L18.5 37 H1 Z" /></g></svg><b className="tname">{t("oppRandom")}</b></> },
                ...others.map((tm) => ({
                  key: tm.name,
                  node: <><span className="stars" aria-label={t("cupTitlesAria", { n: WC_TITLES[tm.name] ?? 0 })}>{Array.from({ length: WC_TITLES[tm.name] ?? 0 }, (_, i) => <Star key={i} />)}</span><Flag name={tm.name} /><span className="kitrow"><KitPiece t={tm} part="shirt" /><KitPiece t={tm} part="shorts" /></span><b className="tname">{teamName(tm.name)}</b></>,
                })),
              ]}
            />
          </>
        );
      })()}
      {(mode === "local" || mode === "online") && (
        <>
          <h2 className="sec">{t(mode === "online" ? "nameHint" : "namesTitle")}</h2>
          <div className="names">
            {(mode === "local" ? [0, 1] : [0]).map((i) => (
              <input
                key={i}
                className="nameinput"
                value={names[i]}
                maxLength={12}
                placeholder={mode === "online" ? t("you") : t(i === 0 ? "p1" : "p2")}
                aria-label={t(i === 0 ? "p1" : "p2")}
                onChange={(e) => onNames(i === 0 ? [e.target.value, names[1]] : [names[0], e.target.value])}
              />
            ))}
          </div>
        </>
      )}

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
