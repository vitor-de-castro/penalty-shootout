import { useEffect, useRef, useState } from "react";

import { track } from "./analytics";
import { music } from "./audio/music";
import { ac, applyAmbient, hasAmbient, roar, sfx } from "./audio/sound";
import { drawBall } from "./canvas/ball";
import { drawCountdown, drawMeter, drawReticle } from "./canvas/hud";
import { clearCel, drawCel } from "./canvas/cel";
import { NO_MOOD, drawKeeper, drawTaker, type Mood } from "./canvas/people";
import { drawFrame, drawNet, drawPitch, resetLayers } from "./canvas/pitch";
import { Cup } from "./components/Cup";
import { FinishScreen } from "./components/FinishScreen";
import { PassScreen, type PassInfo } from "./components/PassScreen";
import { HowTo } from "./components/HowTo";
import { Icon } from "./components/Icon";
import { Lobby } from "./components/Lobby";
import { MenuScreen } from "./components/MenuScreen";
import { TeamPicker } from "./components/TeamPicker";
import { CPU_AIMS, DIFFS, DIVES, KEEPERS, MODES, ROUND_COUNT, TIP_COUNT } from "./game/config";
import { CH, GOAL, H, KICK_MS, RESULT_MS, RUNUP_MS, SAVE_MS, SPOT, TOP, TOTAL_SHOTS, W } from "./game/constants";
import { diveProgress, keeperPose, nearestDive, newGame, powerAt, versus } from "./game/engine";
import { buzz } from "./game/haptics";
import { live } from "./game/live";
import { clamp, lerp, shuffle } from "./game/math";
import { isShootoutOver, takerIndex } from "./game/rules";
import { load, loadScores, store } from "./game/storage";
import { GK_IDX, TEAMS, awayKit, numberOn, pickKeeperKit, seededRandom } from "./game/teams";
import { roundName, t, teamName, tipText, useLang, type Key } from "./i18n";
import type { Banner, DiffId, Dive, Finish, Game, Hud, InstallEvent, Mode, Outcome, Particle, Phase, Point, Scores, Team } from "./game/types";
import { cleanCode, hostRoom, joinRoom, newCode, type Msg, type Room } from "./online";

import "./App.css";

export default function App() {
  useLang(); // re-render everything when the language changes
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewW = useRef(W);
  const aiming = useRef(false);
  const particles = useRef<Particle[]>([]);
  const lastNow = useRef(0);

  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [team, setTeam] = useState<Team>(() => TEAMS.find((x) => x.name === load("ps-team")) ?? TEAMS[0]);
  const [mode, setMode] = useState<Mode>(() => MODES.find((m) => m.id === load("ps-mode2"))?.id ?? "vs");
  const [scores, setScores] = useState<Scores>(loadScores);
  const [hud, setHud] = useState<Hud>({ you: 0, cpu: 0, yourHist: [], cpuHist: [] });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [ui, setUi] = useState<Phase>("aim");
  const [curve, setCurve] = useState<-1 | 0 | 1>(0);
  const [mute, setMute] = useState(() => load("ps-mute") === "1");
  const [vib, setVib] = useState(() => load("ps-vib") !== "0");
  const [names, setNames] = useState<[string, string]>(() => [load("ps-p1") ?? "", load("ps-p2") ?? ""]);
  const [oppName, setOppName] = useState<string>(() => load("ps-opp") ?? "");
  const p1 = names[0].trim() || t("p1"), p2 = names[1].trim() || t("p2");
  const swapArm = useRef(false);
  const swapFor = useRef(0);
  const [friendName, setFriendName] = useState("");
  const [diff, setDiff] = useState<DiffId>(() => { const d = load("ps-diff"); return d === "easy" || d === "hard" ? d : "normal"; });
  const [help, setHelp] = useState<"menu" | "start" | null>(null);
  const [lobby, setLobby] = useState<null | { phase: "menu" | "hosting" | "joining" | "error"; code?: string; msg?: string }>(null);
  const [joinCode, setJoinCode] = useState("");
  const room = useRef<Room | null>(null);
  const onl = useRef<{ host: boolean; remoteDive: { k: number; i: number } | null; pending: number | null; friend: string; round: number; me: boolean; them: boolean }>({ host: false, remoteDive: null, pending: null, friend: "Friend", round: 0, me: false, them: false });
  const [picker, setPicker] = useState<null | { title: string; current?: string; onPick: (tm: Team) => void }>(null);
  const [pass, setPass] = useState<null | PassInfo>(null);
  const local = useRef<{ opp: Team | null; round: number; power: number }>({ opp: null, round: 0, power: 0.78 });
  const [rematch, setRematch] = useState<"none" | "me" | "them">("none");
  const [keeperLabel, setKeeperLabel] = useState("");
  const [vibMsg, setVibMsg] = useState("");
  const [tip, setTip] = useState(() => load("ps-tip") !== "1");
  const [musicOn, setMusicOn] = useState(() => load("ps-music") !== "0");
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const cup = useRef<{ round: number; opps: Team[] }>({ round: 0, opps: [] });
  const doneAt = useRef(0); // when the match ended, so the shooter's pose can ease from "miss" to "slumped"
  const lastGk = useRef<string[]>([]); // goalkeeper colours of the previous match, so the next one differs
  const trail = useRef<{ x: number; y: number; r: number }[]>([]);

  const g = useRef<Game>(newGame(mode, TEAMS[1]));
  const teamRef = useRef(team);
  const scoresRef = useRef(scores);
  teamRef.current = team;
  scoresRef.current = scores;
  live.muted = mute;
  live.vibOn = vib;

  // A shared link (?room=CODE) opens the game straight into joining that room
  useEffect(() => {
    const code = cleanCode(new URLSearchParams(location.search).get("room") ?? "");
    if (code.length === 5) {
      history.replaceState(null, "", location.pathname);
      setMode("online");
      setJoinCode(code);
      setLobby({ phase: "menu" }); // the guest can pick a team first, then tap Join
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember the latest choices as soon as they change
  useEffect(() => {
    store("ps-team", team.name);
    store("ps-mode2", mode);
    store("ps-diff", diff);
    store("ps-p1", names[0]);
    store("ps-p2", names[1]);
    store("ps-opp", oppName);
  }, [team, mode, diff, names, oppName]);

  // The crowd murmur belongs to the match, so it is silent on the home screen
  useEffect(() => { if (hasAmbient()) applyAmbient(screen === "game" && !finish); }, [screen, finish]);
  // the saved stadium/net/player pictures are painted again whenever a match starts or the page comes back,
  // so a phone that dropped their memory in the background can never leave holes in the picture
  useEffect(() => { if (screen === "game") { resetLayers(); clearCel(); } }, [screen]);
  useEffect(() => {
    const redo = () => { if (!document.hidden) { resetLayers(); clearCel(); } };
    document.addEventListener("visibilitychange", redo);
    window.addEventListener("pageshow", redo);
    window.addEventListener("orientationchange", redo);
    return () => { document.removeEventListener("visibilitychange", redo); window.removeEventListener("pageshow", redo); window.removeEventListener("orientationchange", redo); };
  }, []);

  // Menu music. Browsers only allow sound after a first tap, so the first tap or key starts it.
  useEffect(() => {
    if (screen !== "menu" || !musicOn || mute) { music.stop(); return; }
    music.start();
    const unlock = () => { ac(); music.start(); };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [screen, musicOn, mute]);

  // The animation loop lives in an effect that only runs once, so it calls the
  // latest versions of these functions through this ref.
  const api = useRef({
    flightEnd: (_now: number) => {},
    resultEnd: (_now: number) => {},
    saveTimeout: () => {},
    key: (_e: KeyboardEvent) => {},
    net: (_m: Msg) => {},
    netClosed: () => {},
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    // On narrow screens show only the middle of the pitch so the goal is bigger
    const resize = () => {
      viewW.current = window.innerWidth < 640 ? 560 : W;
      canvas.width = viewW.current;
      canvas.height = CH;
    };
    resize();
    window.addEventListener("resize", resize);
    const onKey = (e: KeyboardEvent) => api.current.key(e);
    window.addEventListener("keydown", onKey);
    const onInstall = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    const onInstalled = () => { setInstallEvt(null); track("install"); };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);

    const update = (now: number) => {
      const s = g.current;
      if (s.phase === "runup" && now - s.t0 >= RUNUP_MS) {
        s.phase = "flight";
        s.t0 = now;
        setUi("flight");
        sfx.kick();
        buzz(60);
      } else if (s.phase === "flight" && now - s.t0 >= s.flightMs) {
        api.current.flightEnd(now);
      } else if (s.phase === "result" && now - s.t0 >= RESULT_MS) {
        api.current.resultEnd(now);
      } else if (s.phase === "save" && now - s.t0 >= SAVE_MS) {
        api.current.saveTimeout();
      }
    };

    const draw = (now: number) => {
      const s = g.current;
      const mine = s.myKit ?? teamRef.current;
      const other = s.cpuTeam;
      const kicker = s.turn === "you" ? mine : other;
      let kit = kicker;
      // goalkeeper kits: new colours every match and round, never the same as the shooter's kit
      if (!s.gk) {
        if (s.mode === "online") {
          // both phones draw the same colours: host team first, from a seed they share
          const hostFirst = onl.current.host;
          const rnd = seededRandom(`${hostFirst ? mine.name : other.name}|${hostFirst ? other.name : mine.name}|${onl.current.round}`);
          const a = pickKeeperKit(hostFirst ? mine : other, hostFirst ? other : mine, [], rnd);
          const b = pickKeeperKit(hostFirst ? other : mine, hostFirst ? mine : other, [a], rnd);
          s.gk = hostFirst ? { mine: a, theirs: b } : { mine: b, theirs: a };
        } else {
          const m = pickKeeperKit(mine, other, lastGk.current);
          s.gk = { mine: m, theirs: pickKeeperKit(other, mine, [...lastGk.current, m]) };
        }
        lastGk.current = [s.gk.mine, s.gk.theirs];
      }
      if (s.takerIdx === GK_IDX) {
        const gk = s.turn === "you" ? s.gk.mine : s.gk.theirs;
        kit = { ...kicker, shirt: gk, stripe: undefined, check: undefined, shorts: "#1f2937", socks: "#e5e7eb", num: numberOn(gk) };
      }
      const keeperColor = s.turn === "you" ? s.gk.theirs : s.gk.mine;
      const el = now - s.t0;
      const dt = Math.min(0.05, (now - lastNow.current) / 1000);
      lastNow.current = now;

      ctx.clearRect(0, 0, W, CH);
      ctx.save();
      const hitIt = s.outcome === "goal" || s.outcome === "post" || s.outcome === "bar";
      const sh = s.phase === "result" && hitIt && el < 280 ? (1 - el / 280) * 4 : 0;
      ctx.translate(-(W - viewW.current) / 2 + (Math.random() - 0.5) * sh * 2, TOP + (Math.random() - 0.5) * sh * 2);
      const level = s.cheerPower * clamp(1 - (now - s.cheerT) / 2600);
      drawPitch(ctx, now, level, mine, other, viewW.current);
      drawNet(ctx);

      // keeper
      let pose: ReturnType<typeof keeperPose> = { x: 400, y: 195, rot: 0, raise: 0, kind: "stay" };
      if (s.phase === "flight") pose = keeperPose(s.dive, diveProgress(el));
      else if (s.phase === "result") pose = keeperPose(s.dive, diveProgress(s.flightMs + el));
      else if (s.phase === "done") pose = keeperPose(s.dive, 1);
      else { pose.x = 400 + Math.sin(now / 220) * 8; pose.y = 195 + Math.sin(now / 300) * 2; }
      const keeperLook = (s.turn === "you" ? other : mine).squad[GK_IDX];
      // poses are rounded to a few steps so the cel-shaded sprite can be reused from a cache
      const qRot = Math.round(pose.rot * 20) / 20, qRaise = Math.round(pose.raise * 20) / 20;
      const qNow = Math.round(now / 160 / (Math.PI / 8)) * (Math.PI / 8) * 160; // the glove bob, in 16 steps
      const keeperNum = numberOn(keeperColor);
      // every dive picks which hand reaches for the ball
      if (s.phase === "flight" && swapFor.current !== s.t0) { swapFor.current = s.t0; swapArm.current = Math.random() < 0.5; }
      const otherHand = swapArm.current && pose.kind === "high";
      drawCel(ctx, `k|${keeperColor}|${keeperLook.skin}|${keeperLook.hair}|${qRot}|${qRaise}|${pose.kind}|${otherHand ? "L" : "R"}|${pose.raise < 0.05 ? qNow % (Math.PI * 160 * 2) : 0}`, pose.x, pose.y, 230, 220, 115, 125,
        (c, ax, ay) => drawKeeper(c, ax, ay, qRot, qRaise, pose.kind, qNow, keeperColor, keeperLook.skin, keeperLook.hair, keeperNum, otherHand));
      drawFrame(ctx);

      // taker
      let scored = s.outcome === "goal" && (s.phase === "result" || s.phase === "done");
      // how the shooter feels: hands on head after a miss, slumped shoulders if his side lost the match
      let mood: Mood = NO_MOOD;
      if (s.phase === "done") {
        if (!doneAt.current) doneAt.current = now;
        // survival ends on a miss and practice below 3 goals counts as a poor round; versus modes compare the score
        const lost = s.mode === "survival" ? true : s.mode === "shots" ? s.you < 3 : s.turn === "you" ? s.you < s.cpu : s.cpu < s.you;
        if (lost) {
          scored = false;
          const ramp = clamp((now - doneAt.current) / 600);
          mood = { hands: s.outcome === "goal" ? 0 : 1 - clamp((now - doneAt.current) / 350), slump: ramp };
        }
      } else {
        doneAt.current = 0;
        if (s.phase === "result" && s.outcome !== "goal") mood = { hands: clamp(el / 260), slump: 0 };
      }
      let tx = 300, ty = 506, swing = 0, kick: number | null = null, celebrate = 0;
      if (s.phase === "runup") {
        const p = clamp(el / RUNUP_MS);
        tx = lerp(300, 362, p);
        ty = lerp(506, 452, p);
        swing = el * 0.022;
        if (el > RUNUP_MS - KICK_MS) kick = clamp((el - (RUNUP_MS - KICK_MS)) / KICK_MS);
      } else if (s.phase === "flight" || s.phase === "result" || s.phase === "done") {
        tx = 362; ty = 438; kick = 1;
        if (scored) {
          celebrate = 1;
          if (s.phase === "result" && el < 1300) ty -= Math.abs(Math.sin(el / 140)) * 20;
        }
      }
      const preKick = s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" || s.phase === "runup";

      // ball
      let bx = SPOT.x, by = SPOT.y, br = 11, spin = 0;
      let shadow: Point | undefined;
      if (s.phase === "flight") {
        const p = clamp(el / s.flightMs);
        bx = lerp(SPOT.x, s.target.x, p) + s.shotCurve * 70 * Math.sin(Math.PI * p);
        const ground = lerp(SPOT.y, s.target.y, p);
        by = ground - Math.sin(Math.PI * p) * lerp(95, 45, s.power);
        br = lerp(11, 6.5, p);
        spin = p * 14 * (s.shotCurve === 0 ? 1 : 2.2);
        shadow = { x: bx, y: ground + 8 };
      } else if (s.phase === "result" || s.phase === "done") {
        const d = s.phase === "done" ? RESULT_MS : el;
        br = 6.5;
        spin = 14 + d * 0.01;
        if (s.outcome === "goal") {
          bx = s.target.x;
          by = Math.min(s.target.y + d * 0.02, GOAL.y + GOAL.h - 6);
        } else if (s.outcome === "saved") {
          const dir = s.target.x >= s.dive.x ? 1 : -1;
          bx = s.target.x + dir * d * 0.1;
          by = Math.min(s.target.y + d * 0.06, 270);
        } else if (s.outcome === "post" || s.outcome === "bar") {
          bx = s.target.x + (SPOT.x - s.target.x) * d * 0.0004;
          by = s.target.y + (SPOT.y - s.target.y) * d * 0.0006;
        } else {
          bx = s.target.x + (s.target.x - 400) * d * 0.0004;
          by = s.target.y - d * 0.04;
          br = Math.max(3.5, 6.5 - d * 0.002);
        }
      }

      if (s.phase === "flight") {
        trail.current.push({ x: bx, y: by, r: br });
        if (trail.current.length > 9) trail.current.shift();
        trail.current.forEach((p, i, a) => {
          ctx.fillStyle = `rgba(255,255,255,${(i / a.length) * 0.3})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.35 + 0.5 * (i / a.length)), 0, Math.PI * 2); ctx.fill();
        });
      } else trail.current.length = 0;
      if (preKick) drawBall(ctx, bx, by, br, spin);
      const player = kicker.squad[s.takerIdx];
      const moving = s.phase === "runup" && kick === null;
      const sc = player.h;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath(); ctx.ellipse(tx, ty + 2 * sc, 26 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.fill();
      const kickArg = s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" ? null : kick;
      const q = (v: number, n: number) => Math.round(v * n) / n;
      const qSwing = q(swing, 4), qKick = kickArg === null ? -1 : q(kickArg, 12), qCel = q(celebrate, 10), qHands = q(mood.hands, 10), qSlump = q(mood.slump, 10);
      drawCel(ctx, `t|${kit.name}|${kit.shirt}|${kit.shorts}|${kit.socks}|${kit.num}|${kit.stripe ?? ""}|${kit.check ?? ""}|${player.n}|${player.skin}|${player.hair}|${player.style}|${player.boots}|${sc}|${moving ? qSwing : 0}|${qKick}|${qCel}|${qHands}|${qSlump}`,
        tx, ty, 150 * sc, 190 * sc, 75 * sc, 165 * sc,
        (c, ax, ay) => drawTaker(c, ax, ay, sc, moving ? qSwing : 0, kickArg === null ? null : qKick, kit, qCel, player, moving, 0, { hands: qHands, slump: qSlump }, false));
      if (!preKick) drawBall(ctx, bx, by, br, spin, shadow);

      if (s.phase === "aim") drawReticle(ctx, s.hover.x, s.hover.y, "#fde047");
      if (s.phase === "power") {
        // dotted preview of the curved path
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (let i = 1; i < 14; i++) {
          const p = i / 14;
          const px = lerp(SPOT.x, s.locked.x, p) + s.curve * 70 * Math.sin(Math.PI * p);
          const py = lerp(SPOT.y, s.locked.y, p) - Math.sin(Math.PI * p) * 60;
          ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        drawReticle(ctx, s.locked.x, s.locked.y, "#4ade80");
      }
      if (s.phase === "save") {
        // the six places you can dive to; the closest one to the pointer lights up
        const hot = nearestDive(s.hover);
        for (const d of DIVES) {
          const on = d === hot;
          ctx.fillStyle = on ? "rgba(253,224,71,0.45)" : "rgba(255,255,255,0.14)";
          ctx.strokeStyle = on ? "#fde047" : "rgba(255,255,255,0.6)";
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(d.x, d.y, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }

      // confetti
      for (const p of particles.current) {
        p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      }
      particles.current = particles.current.filter((p) => p.life > 0 && p.y < H + 10);
      ctx.restore();

      // soft vignette
      ctx.save();
      ctx.translate(0, TOP);

      if (s.phase === "power") drawMeter(ctx, viewW.current / 2, powerAt(now, s.t0));
      if (s.phase === "save") drawCountdown(ctx, viewW.current / 2, clamp(1 - el / SAVE_MS));
      ctx.restore();
    };

    const frame = (now: number) => {
      update(now);
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  /* ----- game flow ----- */

  function syncHud() {
    const s = g.current;
    setHud({ you: s.you, cpu: s.cpu, yourHist: [...s.yourHist], cpuHist: [...s.cpuHist] });
  }

  function spawnConfetti() {
    const s = g.current;
    const colors = [teamRef.current.shirt, "#ffffff", "#fde047", s.cpuTeam.shirt];
    for (let i = 0; i < 70; i++) {
      particles.current.push({
        x: GOAL.x + Math.random() * GOAL.w, y: GOAL.y - 10,
        vx: (Math.random() - 0.5) * 280, vy: -120 - Math.random() * 260,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        c: colors[Math.floor(Math.random() * colors.length)], life: 1.8,
      });
    }
  }

  function flightEnd(now: number) {
    const s = g.current;
    const o = s.outcome;
    const mine = s.turn === "you";
    s.phase = "result";
    s.t0 = now;
    if (mine) {
      s.yourHist.push(o);
      if (o === "goal") s.you += 1;
      if (Math.abs(s.power - 0.78) <= 0.08) s.perfect += 1;
      const topCorner = s.target.y < GOAL.y + GOAL.h * 0.34 && (s.target.x < GOAL.x + GOAL.w * 0.2 || s.target.x > GOAL.x + GOAL.w * 0.8);
      if (o === "goal" && topCorner) s.corners += 1;
    }
    else { s.cpuHist.push(o); if (o === "goal") s.cpu += 1; }

    const good = mine ? o === "goal" : o !== "goal"; // good for the player
    if (o === "goal") { sfx.net(); live.netRipple = { x: clamp(s.target.x, GOAL.x + 26, GOAL.x + GOAL.w - 26), y: clamp(s.target.y, GOAL.y + 14, GOAL.y + GOAL.h), t0: performance.now() }; }
    if (o === "saved") sfx.slap();
    if (o === "post") sfx.post();
    if (o === "bar") sfx.bar();
    buzz(
      o === "goal" ? (mine ? [120, 70, 120, 70, 350] : [500])
      : o === "saved" ? (mine ? [300] : [100, 60, 250])
      : o === "missed" ? [250] : [80, 70, 80],
    );
    if (good) roar(mine && o === "goal" ? 1 : 0.55); else sfx.sad();
    if (good) { s.cheerT = now; s.cheerPower = mine && o === "goal" ? 1 : 0.5; }
    if (mine && o === "goal") { spawnConfetti(); sfx.jingle(); }
    if (!mine && o === "saved") sfx.saveJingle();

    const text = t(`${mine ? "b" : "k"}.${o}` as Key);
    setBanner({ text, tone: o === "post" || o === "bar" ? "neutral" : good ? "good" : "bad" });
    setUi("result");
    syncHud();
  }

  function addScore(m: "shots" | "survival", score: number): boolean {
    const list = [...scoresRef.current[m]];
    const prevBest = list.length ? list[0].s : -1;
    if (score > 0) {
      list.push({ s: score, t: teamRef.current.name, d: new Date().toISOString().slice(0, 10) });
      list.sort((a, b) => b.s - a.s);
      list.splice(5);
      store(`ps-hs-${m}`, JSON.stringify(list));
      setScores((prev) => ({ ...prev, [m]: list }));
    }
    return score > 0 && score > prevBest;
  }

  function finishGame() {
    const s = g.current;
    s.phase = "done";
    setUi("done");
    const mineId = teamRef.current.name;
    const theirId = s.cpuTeam.name;
    const lastMiss = s.yourHist.reduce((acc, o, i) => (o !== "goal" ? i : acc), -1);
    const youLabel = s.mode === "local" ? p1 : s.mode === "online" ? names[0].trim() || t("you") : teamName(teamRef.current.name);
    const themLabel = s.mode === "local" ? p2 : s.mode === "online" ? friendName || t("friend") : teamName(s.cpuTeam.name);
    const base = {
      win: false, versus: true, recap: true, myTeam: mineId, theirTeam: theirId, youLabel, themLabel,
      you: s.you, cpu: s.cpu, yourHist: [...s.yourHist], cpuHist: [...s.cpuHist],
      lastMissIdx: lastMiss, stats: [] as string[], newBest: false,
    };
    const mineN = teamName(mineId), theirN = teamName(theirId);
    const shotStats = (): string[] => {
      const out: string[] = [];
      if (s.corners > 0) out.push(t("topCorners", { n: s.corners }));
      if (s.perfect > 0) out.push(t("perfect", { n: s.perfect }));
      const saves = s.cpuHist.filter((o) => o === "saved").length;
      if (saves > 0 && s.mode !== "local") out.push(t("saves", { n: saves }));
      return out;
    };
    if (versus(s.mode)) {
      const win = s.you > s.cpu;
      track(s.mode === "local" ? "finish/local" : `finish/${s.mode}/${win ? "win" : "loss"}`);
      const lostNote = s.cpu - s.you === 1 ? t("lostBy1") : t("lostBy");
      const lossStats = lastMiss >= 0 ? [t("lastMiss", { n: lastMiss + 1 })] : [];
      const shareArgs = { a: mineN, b: theirN, x: s.you, y: s.cpu };
      if (s.mode === "local") {
        setFinish({ ...base, kind: "win", win: true, title: win ? t("p1Wins") : t("p2Wins"), sub: t("beat", win ? { a: mineN, b: theirN } : { a: theirN, b: mineN }), stats: [], lastMissIdx: -1, shareText: t("shareWin", shareArgs) });
        sfx.end(true);
        spawnConfetti();
      } else if (s.mode === "online") {
        setFinish({ ...base, kind: win ? "win" : "lose", win, title: win ? t("youWin") : t("youLose"), sub: win ? t("beat", { a: mineN, b: theirN }) : lostNote, stats: win ? shotStats() : lossStats, shareText: t(win ? "shareWin" : "shareLose", shareArgs) });
        sfx.end(win, true);
        if (win) spawnConfetti();
      } else if (s.mode === "vs") {
        const rec = { ...scoresRef.current.vs };
        if (win) rec.w += 1; else rec.l += 1;
        store("ps-vs", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, vs: rec }));
        const streak = win ? (Number(load("ps-streak")) || 0) + 1 : 0;
        store("ps-streak", String(streak));
        const stats = win ? [...shotStats(), ...(streak >= 2 ? [t("winStreak", { n: streak })] : [])] : lossStats;
        setFinish({ ...base, kind: win ? "win" : "lose", win, title: win ? t("youWin") : t("youLose"), sub: win ? t("beat", { a: mineN, b: theirN }) : lostNote, stats, shareText: t(win ? "shareWin" : "shareLose", shareArgs) });
        sfx.end(win, true);
        if (win) spawnConfetti();
      } else {
        const round = cup.current.round;
        const rec = { ...scoresRef.current.cup };
        if (round > rec.r) rec.r = round;
        const champion = win && round === ROUND_COUNT - 1;
        if (champion) rec.t += 1;
        store("ps-cup", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, cup: rec }));
        if (champion) {
          setFinish({ ...base, kind: "champ", win: true, trophy: true, title: t("champions"), sub: t("finalWin", { a: mineN, b: theirN }), stats: shotStats(), shareText: t("shareChamp", shareArgs) });
          for (let i = 0; i < 4; i++) setTimeout(spawnConfetti, i * 500);
          buzz([200, 100, 200, 100, 500]);
        } else if (win) {
          const nextOpp = teamName(cup.current.opps[round + 1].name);
          setFinish({ ...base, kind: "round", win: true, title: t("roundWon", { r: roundName(round) }), sub: t("nextUp", { r: roundName(round + 1), t: nextOpp }), stats: shotStats(), next: roundName(round + 1), shareText: t("shareWin", shareArgs) });
          spawnConfetti();
        } else {
          setFinish({ ...base, kind: "out", title: t("knockedOut"), sub: t("knockedIn", { r: roundName(round).toLowerCase() }), stats: lossStats, shareText: t("shareCup", { r: roundName(round).toLowerCase(), a: mineN }) });
        }
        sfx.end(win, true);
      }
    } else {
      track(`finish/${s.mode}`);
      const newBest = s.mode === "survival" ? addScore("survival", s.you) : false;
      const survival = s.mode === "survival";
      setFinish({
        ...base, kind: "score", versus: false, recap: !survival, win: s.you >= 3, newBest,
        title: survival ? t("inARow", { n: s.you }) : s.you >= 4 ? t("champion") : s.you >= 3 ? t("notBad") : t("keepPractising"),
        sub: survival ? t("streakEnded") : t("scoredOf", { t: mineN, n: s.you, m: TOTAL_SHOTS }),
        stats: shotStats(),
        shareText: survival ? t("shareSurvival", { n: s.you }) : t("sharePractice", { n: s.you }),
      });
      sfx.end(s.you >= 3);
    }
  }

  function resultEnd(now: number) {
    const s = g.current;
    setBanner(null);
    const over = isShootoutOver(s);
    if (over) { finishGame(); return; }
    if (versus(s.mode)) s.turn = s.turn === "you" ? "cpu" : "you";
    s.takerIdx = s.mode === "online" && !onl.current.host
      ? takerIndex(s.turn, s.yourHist.length, s.cpuHist.length, 2, 0) // the guest's team wears the second set of numbers on both phones
      : takerIndex(s.turn, s.yourHist.length, s.cpuHist.length);
    if (s.mode === "local") { beginKick(); return; }
    s.phase = s.turn === "cpu" ? "save" : "aim";
    s.t0 = now;
    setUi(s.phase);
  }

  // Work out where the ball goes, whether the keeper gets there, then start the run-up
  function launch(aim: Point, power: number, shotCurve: -1 | 0 | 1, dive: Dive) {
    const s = g.current;
    const dev = power - 0.78;
    const spread = dev > 0 ? Math.max(0, dev - 0.08) * 260 : Math.max(0, -dev - 0.08) * 120;
    const mag = (spread + (shotCurve !== 0 ? 10 : 0)) * (0.4 + Math.random() * 0.6);
    const ang = Math.random() * Math.PI * 2;
    const lob = power > 0.92 ? (power - 0.92) * 600 : 0;
    const t = {
      x: clamp(aim.x + Math.cos(ang) * mag, GOAL.x - 90, GOAL.x + GOAL.w + 90),
      y: clamp(aim.y + Math.sin(ang) * mag - lob, GOAL.y - 70, GOAL.y + GOAL.h - 8),
    };
    s.target = t;
    s.power = power;
    s.shotCurve = shotCurve;
    s.flightMs = lerp(950, 470, power);
    s.dive = dive;

    const kp = keeperPose(dive, diveProgress(s.flightMs));
    const topCorner = t.y < GOAL.y + GOAL.h * 0.34 && (t.x < GOAL.x + GOAL.w * 0.2 || t.x > GOAL.x + GOAL.w * 0.8);
    const bonus = (power < 0.45 ? 1.25 : 1) * (topCorner ? 1.18 : 1); // weak shots and top corners get reached more
    const skill = s.turn === "you" ? (live.cfg.reach + (s.mode === "worldcup" ? cup.current.round * 0.02 : 0)) * live.keeperStyle.reachMul : 2 - live.cfg.reach;
    const rx = (dive.wide ? 78 : 44) * bonus * skill;
    const ry = (dive.wide ? 40 : 60) * bonus * skill;
    const right = GOAL.x + GOAL.w;
    const hitPost = (Math.abs(t.x - GOAL.x) <= 10 || Math.abs(t.x - right) <= 10) && t.y >= GOAL.y - 10 && t.y <= GOAL.y + GOAL.h;
    const hitBar = Math.abs(t.y - GOAL.y) <= 10 && t.x >= GOAL.x - 10 && t.x <= right + 10;
    const outside = t.x < GOAL.x || t.x > right || t.y < GOAL.y;
    const reached = ((t.x - kp.x) / rx) ** 2 + ((t.y - kp.y) / ry) ** 2 < 1;
    const nearBar = Math.abs(t.y - GOAL.y) < Math.min(Math.abs(t.x - GOAL.x), Math.abs(t.x - right));
    s.outcome = hitPost && hitBar ? (nearBar ? "bar" : "post") : hitPost ? "post" : hitBar ? "bar" : outside ? "missed" : reached ? "saved" : "goal";

    s.phase = "runup";
    s.t0 = performance.now();
    setUi("runup");
    sfx.whistle();
    if (s.mode === "online") {
      room.current?.send({ t: "shot", k: kickNo(), tx: t.x, ty: t.y, power, curve: shotCurve, flight: s.flightMs, outcome: s.outcome, i: Math.max(0, DIVES.indexOf(dive)) });
    }
  }

  // ----- online play -----
  const kickNo = () => g.current.yourHist.length + g.current.cpuHist.length;

  // ----- pass the phone (two players, one device) -----
  // "Round 3 · Player 1 2-1 Player 2"
  function passContext() {
    const s = g.current;
    const round = Math.max(s.yourHist.length, s.cpuHist.length) + 1;
    return t("passScore", { r: t("roundN", { n: round }), a: p1, x: s.you, y: s.cpu, b: p2 });
  }

  function beginKick(first = false) {
    const s = g.current;
    s.phase = "wait";
    s.t0 = performance.now();
    setUi("wait");
    if (first) { s.phase = "aim"; setUi("aim"); return; } // Player 1 already holds the phone
    const [shooter, keeper] = s.turn === "you" ? [p1, p2] : [p2, p1];
    setPass({
      player: shooter,
      role: "shooter",
      team: (s.turn === "you" ? teamRef.current : s.cpuTeam).name,
      sub: t("passLook", { p: keeper }),
      context: passContext(),
      handover: false, // the shooter already holds the phone after diving
      go: () => { setPass(null); g.current.phase = "aim"; g.current.t0 = performance.now(); setUi("aim"); },
    });
  }

  function startLocal(opp: Team, round = 0) {
    if (round === 0) track("start/local");
    ac();
    applyAmbient(true);
    live.cfg = DIFFS.normal;
    live.powerPeriod = live.cfg.period;
    live.keeperStyle = { readMul: 1, reachMul: 1 };
    setKeeperLabel("");
    local.current = { opp, round, power: 0.78 };
    const keep = g.current.curve;
    g.current = newGame("local", awayKit(opp, teamRef.current));
    g.current.curve = keep;
    g.current.turn = round % 2 === 0 ? "you" : "cpu";
    g.current.takerIdx = g.current.turn === "you" ? 0 : 2;
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setPicker(null);
    syncHud();
    setScreen("game");
    beginKick(round === 0);
  }

  function changeLocalTeams() {
    setPicker({
      title: t("pickP1team"),
      current: team.name,
      onPick: (tm) => {
        setTeam(tm);
        teamRef.current = tm;
        store("ps-team", tm.name);
        setPicker({ title: t("pickP2team"), current: local.current.opp?.name, onPick: (o) => startLocal(o, 0) });
      },
    });
  }

  function sendDive() {
    const s = g.current;
    room.current?.send({ t: "dive", k: kickNo(), i: Math.max(0, DIVES.indexOf(s.dive)) });
    s.phase = "wait";
    setUi("wait");
  }

  function onlineMsg(m: Msg) {
    const s = g.current;
    if (m.t === "hello") { setFriendName((m.name ?? "").trim().slice(0, 12)); onl.current.friend = m.team; onl.current.round = 0; startOnline(m.team); return; }
    if (m.t === "team") { onl.current.friend = m.team; return; }
    if (m.t === "rematch") {
      onl.current.them = true;
      if (onl.current.me) doRematch(); else setRematch("them");
      return;
    }
    if (m.t === "bye") { friendLeft(); return; }
    if (s.mode !== "online") return;
    if (m.t === "dive") {
      onl.current.remoteDive = { k: m.k, i: m.i };
      if (s.phase === "wait" && s.turn === "you" && onl.current.pending !== null && m.k === kickNo()) {
        const power = onl.current.pending;
        onl.current.pending = null;
        launch(s.locked, power, s.curve, DIVES[m.i] ?? DIVES[2]);
      }
    } else if (m.t === "shot") {
      if (s.turn !== "cpu" || s.phase !== "wait" || m.k !== kickNo()) return;
      s.target = { x: m.tx, y: m.ty };
      s.power = m.power;
      s.shotCurve = m.curve as -1 | 0 | 1;
      s.flightMs = m.flight;
      s.outcome = m.outcome as Outcome;
      s.dive = DIVES[m.i] ?? s.dive;
      s.phase = "runup";
      s.t0 = performance.now();
      setUi("runup");
      sfx.whistle();
    }
  }

  function pickOnlineTeam(tm: Team) {
    setTeam(tm);
    teamRef.current = tm;
    store("ps-team", tm.name);
    room.current?.send({ t: "team", team: tm.name });
    setPicker(null);
  }

  function askRematch() {
    onl.current.me = true;
    room.current?.send({ t: "rematch" });
    if (onl.current.them) doRematch(); else setRematch("me");
  }

  function doRematch() {
    onl.current.round += 1;
    track("online/rematch");
    startOnline(onl.current.friend);
  }

  function friendLeft() {
    const s = g.current;
    if (s.mode !== "online" || s.phase === "done") return;
    s.phase = "done";
    setUi("done");
    setBanner(null);
    setFinish({ kind: "left", win: false, versus: true, recap: false, myTeam: teamRef.current.name, theirTeam: s.cpuTeam.name, youLabel: names[0].trim() || t("you"), themLabel: friendName || t("friend"), you: s.you, cpu: s.cpu, yourHist: [...s.yourHist], cpuHist: [...s.cpuHist], lastMissIdx: -1, stats: [], newBest: false, title: t("friendLeft"), sub: t("connClosed"), shareText: "" });
  }

  function closeRoom(tell = true) {
    if (tell) room.current?.send({ t: "bye" });
    room.current?.close();
    room.current = null;
  }

  const handlers = () => ({
    onOpen: () => { room.current?.send({ t: "hello", team: teamRef.current.name, name: names[0].trim().slice(0, 12) }); },
    onMsg: (m: Msg) => api.current.net(m),
    onClose: () => api.current.netClosed(),
    onError: (why: string) => setLobby({ phase: "error", msg: why }),
  });

  async function createRoom() {
    closeRoom(false);
    for (let tries = 0; tries < 4; tries++) {
      const code = newCode();
      setLobby({ phase: "hosting", code });
      try {
        room.current = await hostRoom(code, handlers());
        track("online/room-created");
        return;
      } catch (e) {
        if ((e as Error).message !== "taken") { setLobby({ phase: "error", msg: t("errService") }); return; }
      }
    }
    setLobby({ phase: "error", msg: t("errCreate") });
  }

  async function joinFriend(code: string) {
    const c = cleanCode(code);
    if (c.length < 5) { setLobby({ phase: "error", msg: t("errCode") }); return; }
    closeRoom(false);
    setLobby({ phase: "joining", code: c });
    try { room.current = await joinRoom(c, handlers()); track("online/joined"); }
    catch { setLobby({ phase: "error", msg: t("errService") }); }
  }

  function startOnline(friendTeam: string) {
    if (!room.current) return;
    ac();
    applyAmbient(true);
    live.cfg = DIFFS.normal;
    live.powerPeriod = live.cfg.period;
    live.keeperStyle = { readMul: 1, reachMul: 1 };
    setKeeperLabel("");
    const opp = TEAMS.find((x) => x.name === friendTeam) ?? TEAMS[1];
    const host = room.current.host;
    const round = onl.current.round;
    if (round === 0) track("start/online");
    onl.current = { host, remoteDive: null, pending: null, friend: friendTeam, round, me: false, them: false };
    setRematch("none");
    const first = host === (round % 2 === 0); // the kicker who starts swaps with every rematch
    const keep = g.current.curve;
    // both phones show the same kits: the host wears its home kit, the guest changes if the colours clash
    const hostTeam = host ? teamRef.current : opp;
    const guestTeam = host ? opp : teamRef.current;
    const guestKit = awayKit(guestTeam, hostTeam);
    g.current = newGame("online", host ? guestKit : hostTeam);
    g.current.myKit = host ? null : guestKit;
    g.current.curve = keep;
    g.current.turn = first ? "you" : "cpu";
    g.current.phase = first ? "aim" : "save";
    g.current.t0 = performance.now();
    g.current.takerIdx = first ? (host ? 0 : 2) : (host ? 2 : 0);
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setLobby(null);
    setUi(g.current.phase);
    syncHud();
    setScreen("game");
  }

  // Your kick: the computer keeper picks a dive
  function shoot(power: number) {
    const s = g.current;
    if (s.phase !== "power") return;
    if (s.mode === "local") {
      local.current.power = power;
      s.phase = "wait";
      setUi("wait");
      const [shooter, keeper] = s.turn === "you" ? [p1, p2] : [p2, p1];
      setPass({
        player: keeper,
        role: "keeper",
        team: (s.turn === "you" ? s.cpuTeam : teamRef.current).name,
        sub: t("passHands", { p: shooter }),
        context: passContext(),
        handover: true,
        go: () => { setPass(null); g.current.phase = "save"; g.current.t0 = performance.now(); setUi("save"); },
      });
      return;
    }
    if (s.mode === "online") {
      const d = onl.current.remoteDive;
      if (d && d.k === kickNo()) launch(s.locked, power, s.curve, DIVES[d.i] ?? DIVES[2]);
      else { onl.current.pending = power; s.phase = "wait"; setUi("wait"); }
      return;
    }
    const cupBoost = s.mode === "worldcup" ? cup.current.round * 0.05 : 0;
    const base = Math.min(0.65, live.cfg.read + cupBoost + (s.mode === "survival" ? 0.04 * s.you : 0));
    const w = GOAL.w, top = s.locked.y < GOAL.y + GOAL.h * 0.34;
    const corner = top && (s.locked.x < GOAL.x + w * 0.2 || s.locked.x > GOAL.x + w * 0.8);
    // the keeper watches the top corners more closely, because they are the classic spot
    const cornerRead = Math.min(0.7, 0.2 + live.cfg.read);
    const readChance = Math.min(0.85, (corner ? Math.max(base, cornerRead) * (s.curve !== 0 ? 0.6 : 1) : s.curve !== 0 ? base * 0.25 : base) * live.keeperStyle.readMul);
    const dive = Math.random() < readChance ? nearestDive(s.locked) : DIVES[Math.floor(Math.random() * DIVES.length)];
    launch(s.locked, power, s.curve, dive);
  }

  // Computer's kick: you are the keeper and already picked s.dive
  function cpuShoot() {
    const s = g.current;
    const base = CPU_AIMS[Math.floor(Math.random() * CPU_AIMS.length)];
    const aim = { x: base.x + (Math.random() - 0.5) * 30, y: base.y + (Math.random() - 0.5) * 20 };
    const power = live.cfg.cpuMin + Math.random() * live.cfg.cpuRange;
    const swerve: -1 | 0 | 1 = Math.random() < 0.2 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    launch(aim, power, swerve, s.dive);
  }

  function chooseDive(p: Point) {
    const s = g.current;
    if (s.phase !== "save") return;
    s.dive = nearestDive(p);
    if (s.mode === "local") launch(s.locked, local.current.power, s.curve, s.dive);
    else if (s.mode === "online") sendDive();
    else cpuShoot();
  }

  function lockAim(t: Point) {
    const s = g.current;
    s.hover = t;
    s.locked = t;
    s.phase = "power";
    s.t0 = performance.now();
    setUi("power");
  }

  api.current = {
    flightEnd,
    resultEnd,
    saveTimeout: () => {
      const s = g.current;
      s.dive = DIVES[2];
      if (s.mode === "local") launch(s.locked, local.current.power, s.curve, s.dive);
      else if (s.mode === "online") sendDive();
      else cpuShoot();
    },
    net: onlineMsg,
    netClosed: friendLeft,
    key: (e: KeyboardEvent) => {
      if (screen !== "game" || finish) return;
      const s = g.current;
      const moves: Record<string, Point> = {
        ArrowLeft: { x: -16, y: 0 }, ArrowRight: { x: 16, y: 0 }, ArrowUp: { x: 0, y: -12 }, ArrowDown: { x: 0, y: 12 },
      };
      if ((s.phase === "aim" || s.phase === "save") && moves[e.code]) {
        e.preventDefault();
        s.hover = {
          x: clamp(s.hover.x + moves[e.code].x, GOAL.x - 50, GOAL.x + GOAL.w + 50),
          y: clamp(s.hover.y + moves[e.code].y, GOAL.y - 40, GOAL.y + GOAL.h - 8),
        };
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        ac();
        if (s.phase === "aim") lockAim(s.hover);
        else if (s.phase === "power") shoot(powerAt(performance.now(), s.t0));
        else if (s.phase === "save") chooseDive(s.hover);
      }
    },
  };

  /* ----- input ----- */

  function toCanvas(e: React.PointerEvent<HTMLCanvasElement>, lifted = true) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const scale = viewW.current / rect.width;
    // on touch screens the reticle sits above the finger so it stays visible
    const lift = lifted && e.pointerType === "touch" ? 60 * scale : 0;
    const x = (e.clientX - rect.left) * scale + (W - viewW.current) / 2;
    const y = (e.clientY - rect.top) * scale - lift - TOP;
    return {
      x: clamp(x, GOAL.x - 50, GOAL.x + GOAL.w + 50),
      y: clamp(y, GOAL.y - 40, GOAL.y + GOAL.h - 8),
    };
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const s = g.current;
    if (s.phase === "save" && e.pointerType === "mouse") s.hover = toCanvas(e, false);
    else if (s.phase === "aim" && (e.pointerType === "mouse" || aiming.current)) s.hover = toCanvas(e);
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    ac(); // unlock audio on the first tap
    if (tip) { setTip(false); store("ps-tip", "1"); }
    const s = g.current;
    // buzz inside the tap itself: Android only allows vibration straight from a user gesture on some browsers
    if (s.phase === "power") { buzz(70); shoot(powerAt(performance.now(), s.t0)); return; }
    if (s.phase === "save") { buzz(70); chooseDive(toCanvas(e, false)); return; }
    if (s.phase !== "aim") return;
    if (e.pointerType === "mouse") { lockAim(toCanvas(e)); return; } // mouse: click to lock the aim
    // touch: press and drag to aim, release to lock
    aiming.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.hover = toCanvas(e);
  }

  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!aiming.current) return;
    aiming.current = false;
    if (g.current.phase === "aim") lockAim(toCanvas(e));
  }

  /* ----- menu / controls ----- */

  function startGame(nextMatch = false) {
    if (!nextMatch) track(`start/${mode}`);
    ac();
    applyAmbient(true);
    store("ps-team", team.name);
    store("ps-mode2", mode);
    store("ps-diff", diff);
    live.cfg = DIFFS[diff];
    live.powerPeriod = live.cfg.period;
    const ki = Math.floor(Math.random() * KEEPERS.length);
    live.keeperStyle = KEEPERS[ki];
    setKeeperLabel(`${t(`keeper.${ki}.name` as Key)}: ${t(`keeper.${ki}.note` as Key)}`);
    let opp: Team;
    if (mode === "worldcup") {
      if (nextMatch) cup.current.round += 1;
      else cup.current = { round: 0, opps: shuffle(TEAMS.filter((x) => x.name !== team.name)).slice(0, ROUND_COUNT) };
      opp = cup.current.opps[cup.current.round];
    } else {
      const others = TEAMS.filter((x) => x.name !== team.name);
      opp = others.find((x) => x.name === oppName) ?? others[Math.floor(Math.random() * others.length)];
    }
    const cpuTeam = awayKit(opp, team);
    const keep = g.current.curve;
    g.current = newGame(mode, cpuTeam);
    g.current.curve = keep;
    particles.current = [];
    setBanner(null);
    setFinish(null);
    setUi("aim");
    syncHud();
    setScreen("game");
  }

  function chooseCurve(c: -1 | 0 | 1) {
    g.current.curve = c;
    setCurve(c);
    (document.activeElement as HTMLElement | null)?.blur();
  }

  // First time: show how to play before the first kick
  function kickOff() {
    if (mode === "online") { setLobby({ phase: "menu" }); return; }
    if (mode === "local") { setPicker({ title: t("pickP2team"), current: undefined, onPick: (o) => startLocal(o, 0) }); return; }
    if (load("ps-help") !== "1") { setHelp("start"); return; }
    startGame();
  }

  function closeHelp(start: boolean) {
    store("ps-help", "1");
    setHelp(null);
    if (start) startGame();
  }

  function toggleMusic() {
    if (musicOn && !mute) { setMusicOn(false); store("ps-music", "0"); return; }
    setMusicOn(true);
    store("ps-music", "1");
    if (mute) toggleMute();
  }

  function toggleVib() {
    const next = !vib;
    live.vibOn = next;
    store("ps-vib", next ? "1" : "0");
    setVib(next);
    if (next) {
      const ok = buzz([150, 100, 300]);
      setVibMsg(ok ? t("vibMsgOk") : t("vibMsgBlocked"));
      window.setTimeout(() => setVibMsg(""), 5000);
    } else setVibMsg("");
  }

  async function install() {
    if (!installEvt) return;
    await installEvt.prompt();
    setInstallEvt(null);
  }

  function toggleMute() {
    const next = !mute;
    live.muted = next;
    store("ps-mute", next ? "1" : "0");
    setMute(next);
    applyAmbient(screen === "game" && !finish);
  }

  /* ----- render ----- */

  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const g0 = g.current;
  const inResult = ui === "result" || ui === "done";
  const taken = g0.turn === "you" ? hud.yourHist.length : hud.cpuHist.length;
  const kickLabel =
    versus(mode) ? `${t("roundN", { n: inResult ? taken : taken + 1 })} · ${mode === "local" ? (g0.turn === "you" ? p1 : p2) : g0.turn === "you" ? t("yourKick") : t("theirKick")}`
    : mode === "survival" ? t("shotN", { n: inResult ? taken : taken + 1 })
    : t("shotOf", { n: Math.min(hud.yourHist.length + 1, TOTAL_SHOTS), t: TOTAL_SHOTS });
  const taker = `#${(g0.turn === "you" ? team : g0.cpuTeam).squad[g0.takerIdx].n}`;
  const hint =
    ui === "aim" ? t(coarse ? "hAimTouch" : "hAimMouse")
    : ui === "power" ? t(coarse ? "hPowerTouch" : "hPowerMouse")
    : ui === "save" ? t(coarse ? "hSaveTouch" : "hSaveMouse")
    : ui === "wait" ? (mode === "local" ? t("hPass") : g0.turn === "you" ? t("hWaitDive") : t("hWaitShot"))
    : "";
  const dots = (hist: Outcome[]) =>
    Array.from({ length: Math.max(TOTAL_SHOTS, hist.length) }, (_, i) => (
      <span key={i} className={`dot ${hist[i] ? (hist[i] === "goal" ? "hit" : "miss") : ""}`} />
    ));
  const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const iosHint = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone;
  let primary: { label: string; onClick: () => void; disabled?: boolean; arrow?: boolean } | null = null;
  let secondary: { label: string; onClick: () => void } | null = null;
  if (finish) {
    if (finish.next) primary = { label: finish.next, arrow: true, onClick: () => startGame(true) };
    else if (mode === "local") {
      primary = { label: t("rematch"), onClick: () => startLocal(local.current.opp ?? TEAMS[1], local.current.round + 1) };
      secondary = { label: t("changeTeams"), onClick: changeLocalTeams };
    } else if (mode === "online") {
      if (finish.kind !== "left") {
        primary = { label: rematch === "me" ? t("waitingFriend") : rematch === "them" ? t("acceptRematch") : t("rematch"), disabled: rematch === "me", onClick: askRematch };
        secondary = { label: t("changeTeam"), onClick: () => setPicker({ title: t("changeTeam"), current: team.name, onPick: pickOnlineTeam }) };
      }
    } else {
      primary = { label: mode === "worldcup" ? t("newTournament") : mode === "vs" && !finish.win ? t("rematch") : t("playAgain"), onClick: () => startGame() };
    }
  }
  return (
    <main className="game">
      {lobby && (
        <Lobby
          lobby={lobby}
          team={team}
          joinCode={joinCode}
          onJoinCode={setJoinCode}
          onChangeTeam={() => setPicker({ title: t("yourTeam"), current: team.name, onPick: pickOnlineTeam })}
          onCreate={createRoom}
          onJoin={joinFriend}
          onBack={() => setLobby({ phase: "menu" })}
          onClose={() => { closeRoom(); setLobby(null); }}
        />
      )}
      {picker && <TeamPicker title={picker.title} current={picker.current} onPick={picker.onPick} onClose={() => setPicker(null)} />}
      {help && <HowTo onClose={() => closeHelp(false)} onConfirm={help === "start" ? () => closeHelp(true) : undefined} />}

      {screen === "menu" && (
        <MenuScreen
          mode={mode}
          onMode={setMode}
          diff={diff}
          onDiff={setDiff}
          team={team}
          onTeam={setTeam}
          oppName={oppName}
          onOpp={setOppName}
          names={names}
          onNames={setNames}
          scores={scores}
          musicOn={musicOn}
          mute={mute}
          canInstall={!!installEvt}
          iosHint={iosHint}
          onHelp={() => setHelp("menu")}
          onMusic={toggleMusic}
          onKickOff={kickOff}
          onInstall={install}
        />
      )}

      <div style={{ display: screen === "game" ? "block" : "none" }}>
        <div className="topbar">
          <button className="tool menubtn" onClick={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }} aria-label={t("backMenu")}><Icon name="chevron-left" size={16} /> {t("menu")}</button>
          <h1 className="minilogo"><span>Penalty</span> <b>Shootout</b></h1>
          <div className="tools">
            <button className="tool sq" onClick={() => setHelp("menu")} aria-label={t("helpAria")}><Icon name="help-circle" size={18} /></button>
            {canVibrate && <button className="tool sq" onClick={toggleVib} aria-label={vib ? t("vibOn") : t("vibOff")}><Icon name={vib ? "vibrate" : "vibrate-off"} size={18} /></button>}
            <button className="tool sq" onClick={toggleMute} aria-label={mute ? t("unmute") : t("mute")}><Icon name={mute ? "volume-x" : "volume-2"} size={18} /></button>
          </div>
        </div>
        <div className="hud">
          {mode === "worldcup" && <div className="roundbar"><Cup size={24} /> {t("wcRound", { r: roundName(cup.current.round), t: teamName(g0.cpuTeam.name) })}</div>}
          {versus(mode) ? (
            <div className="vs">
              <div className="vsrow"><span className="who">{mode === "local" ? p1 : mode === "online" ? names[0].trim() || t("you") : teamName(team.name)}</span><b>{hud.you}</b><span className="dots">{dots(hud.yourHist)}</span></div>
              <div className="vsrow"><span className="who">{mode === "online" ? friendName || t("friend") : mode === "local" ? p2 : teamName(g0.cpuTeam.name)}</span><b>{hud.cpu}</b><span className="dots">{dots(hud.cpuHist)}</span></div>
            </div>
          ) : mode === "survival" ? (
            <span className="score">{t("streakLine", { n: hud.you, b: scores.survival[0]?.s ?? 0 })}</span>
          ) : (
            <>
              <span className="score">{t("scoreLine", { n: hud.you, t: TOTAL_SHOTS })}</span>
              <span className="dots">{dots(hud.yourHist)}</span>
            </>
          )}
        </div>

        <div className={`stage ${tip ? "tipping" : ""}`}>
          <canvas
            ref={canvasRef}
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={() => { aiming.current = false; }}
            aria-label={t("pitchAria")}
          />
          {tip && !finish && (
            <div className="tip" aria-hidden="true">
              <span className="ring" />
              <p>{t("tipTouch")}</p>
            </div>
          )}
          {banner && <div className={`banner ${banner.tone}`}>{banner.text}</div>}
        </div>

        {pass && <PassScreen info={pass} />}

        {finish && (
          <FinishScreen
            f={finish}
            team={team}
            record={mode === "vs" ? scores.vs : null}
            table={mode === "survival" ? scores.survival : null}
            rematchNote={mode === "online" && rematch === "them" ? t("friendRematch") : null}
            primary={primary}
            secondary={secondary}
            onMenu={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }}
          />
        )}

        <div className="curve" role="group" aria-label={t("curveGroup")}>
          {([-1, 0, 1] as const).map((c) => (
            <button key={c} className={curve === c ? "on" : ""} onClick={() => chooseCurve(c)}>
              {c === -1 ? <><Icon name="corner-up-right" size={16} /> {t("swerveL")}</> : c === 1 ? <>{t("swerveR")} <Icon name="corner-up-left" size={16} /></> : t("straight")}
            </button>
          ))}
        </div>

        {vibMsg && <p className="vibmsg" role="status">{vibMsg}</p>}
        <p className="hint">{!finish ? `${kickLabel} (${taker})${hint ? `: ${hint}` : ""}` : ""}</p>

        {versus(mode) && <p className="keepertype">{keeperLabel && <><Icon name="shield" size={14} /> {t("keeperIs", { s: keeperLabel })}</>}</p>}
        <p className="tipline"><Icon name="zap" size={14} /> {tipText(hud.yourHist.length % TIP_COUNT)}</p>
      </div>
    </main>
  );
}
