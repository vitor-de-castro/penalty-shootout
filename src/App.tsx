import { useEffect, useRef, useState } from "react";

import { track } from "./analytics";
import { music } from "./audio/music";
import { ac, applyAmbient, hasAmbient, roar, sfx } from "./audio/sound";
import { drawBall } from "./canvas/ball";
import { drawCountdown, drawMeter, drawReticle } from "./canvas/hud";
import { drawKeeper, drawTaker } from "./canvas/people";
import { drawFrame, drawNet, drawPitch } from "./canvas/pitch";
import { Celebration } from "./components/Celebration";
import { Cup } from "./components/Cup";
import { HowTo } from "./components/HowTo";
import { Icon } from "./components/Icon";
import { Lobby } from "./components/Lobby";
import { MenuScreen } from "./components/MenuScreen";
import { ScoreTable } from "./components/ScoreTable";
import { TeamPicker } from "./components/TeamPicker";
import { CPU_AIMS, DIFFS, DIVES, KEEPERS, MODES, ROUNDS, TIPS } from "./game/config";
import { GOAL, H, KICK_MS, RESULT_MS, RUNUP_MS, SAVE_MS, SPOT, TOTAL_SHOTS, W } from "./game/constants";
import { diveProgress, keeperPose, nearestDive, newGame, powerAt, versus } from "./game/engine";
import { buzz } from "./game/haptics";
import { live } from "./game/live";
import { clamp, lerp, shuffle } from "./game/math";
import { isShootoutOver, takerIndex } from "./game/rules";
import { load, loadScores, store } from "./game/storage";
import { GK_IDX, TEAMS, awayKit, colourDist, keeperKit } from "./game/teams";
import type { Banner, DiffId, Dive, Finish, Game, Hud, InstallEvent, Mode, Outcome, Particle, Phase, Point, Scores, Team } from "./game/types";
import { cleanCode, hostRoom, joinRoom, newCode, type Msg, type Room } from "./online";

import "./App.css";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewW = useRef(W);
  const aiming = useRef(false);
  const particles = useRef<Particle[]>([]);
  const lastNow = useRef(0);

  const [screen, setScreen] = useState<"menu" | "game">("menu");
  const [team, setTeam] = useState<Team>(() => TEAMS.find((t) => t.name === load("ps-team")) ?? TEAMS[0]);
  const [mode, setMode] = useState<Mode>(() => MODES.find((m) => m.id === load("ps-mode2"))?.id ?? "vs");
  const [scores, setScores] = useState<Scores>(loadScores);
  const [hud, setHud] = useState<Hud>({ you: 0, cpu: 0, yourHist: [], cpuHist: [] });
  const [banner, setBanner] = useState<Banner | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [ui, setUi] = useState<Phase>("aim");
  const [curve, setCurve] = useState<-1 | 0 | 1>(0);
  const [mute, setMute] = useState(() => load("ps-mute") === "1");
  const [vib, setVib] = useState(() => load("ps-vib") !== "0");
  const [diff, setDiff] = useState<DiffId>(() => { const d = load("ps-diff"); return d === "easy" || d === "hard" ? d : "normal"; });
  const [help, setHelp] = useState<"menu" | "start" | null>(null);
  const [lobby, setLobby] = useState<null | { phase: "menu" | "hosting" | "joining" | "error"; code?: string; msg?: string }>(null);
  const [joinCode, setJoinCode] = useState("");
  const room = useRef<Room | null>(null);
  const onl = useRef<{ host: boolean; remoteDive: { k: number; i: number } | null; pending: number | null; friend: string; round: number; me: boolean; them: boolean }>({ host: false, remoteDive: null, pending: null, friend: "Friend", round: 0, me: false, them: false });
  const [picker, setPicker] = useState<null | { title: string; current?: string; onPick: (t: Team) => void }>(null);
  const [pass, setPass] = useState<null | { title: string; sub: string; btn: string; go: () => void }>(null);
  const local = useRef<{ opp: Team | null; round: number; power: number }>({ opp: null, round: 0, power: 0.78 });
  const [rematch, setRematch] = useState<"none" | "me" | "them">("none");
  const [keeperLabel, setKeeperLabel] = useState("");
  const [vibMsg, setVibMsg] = useState("");
  const [tip, setTip] = useState(() => load("ps-tip") !== "1");
  const [musicOn, setMusicOn] = useState(() => load("ps-music") !== "0");
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const cup = useRef<{ round: number; opps: Team[] }>({ round: 0, opps: [] });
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
  }, [team, mode, diff]);

  // The crowd murmur belongs to the match, so it is silent on the home screen
  useEffect(() => { if (hasAmbient()) applyAmbient(screen === "game"); }, [screen]);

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
      canvas.height = H;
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
      const mine = teamRef.current;
      const other = s.cpuTeam;
      const kicker = s.turn === "you" ? mine : other;
      const defender = s.turn === "you" ? other : mine;
      let kit = kicker;
      if (s.takerIdx === GK_IDX) {
        const gk = keeperKit(kicker, defender);
        kit = { ...kicker, shirt: gk, stripe: undefined, check: undefined, shorts: "#1f2937", socks: "#e5e7eb", num: colourDist(gk, "#111827") < 140 ? "#f8fafc" : "#111827" };
      }
      const keeperColor = keeperKit(defender, kit);
      const el = now - s.t0;
      const dt = Math.min(0.05, (now - lastNow.current) / 1000);
      lastNow.current = now;

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      const hitIt = s.outcome === "goal" || s.outcome === "post" || s.outcome === "bar";
      const sh = s.phase === "result" && hitIt && el < 280 ? (1 - el / 280) * 4 : 0;
      ctx.translate(-(W - viewW.current) / 2 + (Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
      const level = s.cheerPower * clamp(1 - (now - s.cheerT) / 2600);
      drawPitch(ctx, now, level, mine, other);
      drawNet(ctx);

      // keeper
      let pose: ReturnType<typeof keeperPose> = { x: 400, y: 195, rot: 0, raise: 0, kind: "stay" };
      if (s.phase === "flight") pose = keeperPose(s.dive, diveProgress(el));
      else if (s.phase === "result") pose = keeperPose(s.dive, diveProgress(s.flightMs + el));
      else if (s.phase === "done") pose = keeperPose(s.dive, 1);
      else { pose.x = 400 + Math.sin(now / 220) * 8; pose.y = 195 + Math.sin(now / 300) * 2; }
      const keeperLook = (s.turn === "you" ? other : mine).squad[GK_IDX];
      drawKeeper(ctx, pose.x, pose.y, pose.rot, pose.raise, pose.kind, now, keeperColor, keeperLook.skin, keeperLook.hair);
      drawFrame(ctx);

      // taker
      const scored = s.outcome === "goal" && (s.phase === "result" || s.phase === "done");
      let tx = 300, ty = 492, swing = 0, kick: number | null = null, celebrate = 0;
      if (s.phase === "runup") {
        const p = clamp(el / RUNUP_MS);
        tx = lerp(300, 362, p);
        ty = lerp(492, 438, p);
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
      drawTaker(ctx, tx, ty, player.h, swing, s.phase === "aim" || s.phase === "power" || s.phase === "save" || s.phase === "wait" ? null : kick, kit, celebrate, player, moving);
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
      const vw = viewW.current;
      const vg = ctx.createRadialGradient(vw / 2, H * 0.5, H * 0.35, vw / 2, H * 0.5, Math.max(vw, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, vw, H);

      if (s.phase === "power") drawMeter(ctx, viewW.current / 2, powerAt(now, s.t0));
      if (s.phase === "save") drawCountdown(ctx, viewW.current / 2, clamp(1 - el / SAVE_MS));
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
    if (mine) { s.yourHist.push(o); if (o === "goal") s.you += 1; }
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

    const text = mine
      ? { goal: "GOAL!", saved: "SAVED!", missed: "MISSED!", post: "POST!", bar: "BAR!" }[o]
      : { goal: "CONCEDED!", saved: "YOU SAVED IT!", missed: "THEY MISSED!", post: "OFF THE POST!", bar: "OFF THE BAR!" }[o];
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
    if (versus(s.mode)) {
      const win = s.you > s.cpu;
      track(s.mode === "local" ? "finish/local" : `finish/${s.mode}/${win ? "win" : "loss"}`);
      const mineName = teamRef.current.name;
      const result = `${mineName} ${s.you} – ${s.cpu} ${s.cpuTeam.name}`;
      if (s.mode === "local") {
        setFinish({ title: win ? "Player 1 wins!" : "Player 2 wins!", detail: result, newBest: false });
        sfx.end(true);
      } else if (s.mode === "online") {
        setFinish({ title: win ? "You win!" : "You lose", detail: result, newBest: false });
        sfx.end(win, true);
      } else if (s.mode === "vs") {
        const rec = { ...scoresRef.current.vs };
        if (win) rec.w += 1; else rec.l += 1;
        store("ps-vs", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, vs: rec }));
        setFinish({ title: win ? "You win!" : "You lose", detail: result, newBest: false });
        sfx.end(win, true);
      } else {
        const round = cup.current.round;
        const rec = { ...scoresRef.current.cup };
        if (round > rec.r) rec.r = round;
        const champion = win && round === ROUNDS.length - 1;
        if (champion) rec.t += 1;
        store("ps-cup", JSON.stringify(rec));
        setScores((prev) => ({ ...prev, cup: rec }));
        if (champion) {
          setFinish({ title: "WORLD CHAMPIONS!", detail: `${result} in the final`, newBest: false, trophy: true });
          for (let i = 0; i < 4; i++) setTimeout(spawnConfetti, i * 500);
          buzz([200, 100, 200, 100, 500]);
        } else if (win) {
          setFinish({ title: `${ROUNDS[round]} won!`, detail: `${result}. Next: ${ROUNDS[round + 1]} vs ${cup.current.opps[round + 1].name}`, newBest: false, next: ROUNDS[round + 1] });
        } else {
          setFinish({ title: "Knocked out", detail: `${result} in the ${ROUNDS[round].toLowerCase()}`, newBest: false });
        }
        sfx.end(win, true);
      }
    } else {
      track(`finish/${s.mode}`);
      const newBest = s.mode === "survival" ? addScore("survival", s.you) : false;
      setFinish({
        title: s.mode === "survival"
          ? `${s.you} in a row`
          : s.you >= 4 ? "Champion!" : s.you >= 3 ? "Not bad!" : "Keep practising!",
        detail: s.mode === "survival" ? "Streak ended" : `${teamRef.current.name} scored ${s.you} out of ${TOTAL_SHOTS}`,
        newBest,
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
    s.takerIdx = takerIndex(s.turn, s.yourHist.length, s.cpuHist.length);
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
  function beginKick() {
    const s = g.current;
    s.phase = "wait";
    s.t0 = performance.now();
    setUi("wait");
    const [shooter, keeper] = s.turn === "you" ? ["Player 1", "Player 2"] : ["Player 2", "Player 1"];
    setPass({
      title: `${shooter}: you shoot`,
      sub: `${keeper}, look away and don't peek!`,
      btn: "I'm ready",
      go: () => { setPass(null); g.current.phase = "aim"; g.current.t0 = performance.now(); setUi("aim"); },
    });
  }

  function startLocal(opp: Team, round = 0) {
    if (round === 0) track("start/local");
    ac();
    applyAmbient(true);
    live.cfg = DIFFS.normal;
    live.powerPeriod = live.cfg.period;
    live.keeperStyle = { name: "", note: "", readMul: 1, reachMul: 1 };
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
    beginKick();
  }

  function changeLocalTeams() {
    setPicker({
      title: "Player 1: pick your team",
      current: team.name,
      onPick: (t) => {
        setTeam(t);
        teamRef.current = t;
        store("ps-team", t.name);
        setPicker({ title: "Player 2: pick your team", current: local.current.opp?.name, onPick: (o) => startLocal(o, 0) });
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
    if (m.t === "hello") { onl.current.friend = m.team; onl.current.round = 0; startOnline(m.team); return; }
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

  function pickOnlineTeam(t: Team) {
    setTeam(t);
    teamRef.current = t;
    store("ps-team", t.name);
    room.current?.send({ t: "team", team: t.name });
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
    setFinish({ title: "Friend left", detail: "The connection was closed.", newBest: false });
  }

  function closeRoom(tell = true) {
    if (tell) room.current?.send({ t: "bye" });
    room.current?.close();
    room.current = null;
  }

  const handlers = () => ({
    onOpen: () => { room.current?.send({ t: "hello", team: teamRef.current.name }); },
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
        if ((e as Error).message !== "taken") { setLobby({ phase: "error", msg: "Could not reach the matchmaking service. Check your connection and try again." }); return; }
      }
    }
    setLobby({ phase: "error", msg: "Could not create a room. Try again." });
  }

  async function joinFriend(code: string) {
    const c = cleanCode(code);
    if (c.length < 5) { setLobby({ phase: "error", msg: "Enter the 5-character room code." }); return; }
    closeRoom(false);
    setLobby({ phase: "joining", code: c });
    try { room.current = await joinRoom(c, handlers()); track("online/joined"); }
    catch { setLobby({ phase: "error", msg: "Could not reach the matchmaking service. Check your connection and try again." }); }
  }

  function startOnline(friendTeam: string) {
    if (!room.current) return;
    ac();
    applyAmbient(true);
    live.cfg = DIFFS.normal;
    live.powerPeriod = live.cfg.period;
    live.keeperStyle = { name: "", note: "", readMul: 1, reachMul: 1 };
    setKeeperLabel("");
    const opp = TEAMS.find((t) => t.name === friendTeam) ?? TEAMS[1];
    const host = room.current.host;
    const round = onl.current.round;
    if (round === 0) track("start/online");
    onl.current = { host, remoteDive: null, pending: null, friend: friendTeam, round, me: false, them: false };
    setRematch("none");
    const first = host === (round % 2 === 0); // the kicker who starts swaps with every rematch
    const keep = g.current.curve;
    g.current = newGame("online", awayKit(opp, teamRef.current));
    g.current.curve = keep;
    g.current.turn = first ? "you" : "cpu";
    g.current.phase = first ? "aim" : "save";
    g.current.t0 = performance.now();
    g.current.takerIdx = first ? 0 : 2;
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
      const [shooter, keeper] = s.turn === "you" ? ["Player 1", "Player 2"] : ["Player 2", "Player 1"];
      setPass({
        title: `${keeper}: you're the keeper`,
        sub: `Pass the phone to ${keeper}. ${shooter}, hands off!`,
        btn: "I'm ready",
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
    const y = (e.clientY - rect.top) * scale - lift;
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
    live.keeperStyle = KEEPERS[Math.floor(Math.random() * KEEPERS.length)];
    setKeeperLabel(`${live.keeperStyle.name}: ${live.keeperStyle.note}`);
    let opp: Team;
    if (mode === "worldcup") {
      if (nextMatch) cup.current.round += 1;
      else cup.current = { round: 0, opps: shuffle(TEAMS.filter((t) => t.name !== team.name)).slice(0, ROUNDS.length) };
      opp = cup.current.opps[cup.current.round];
    } else {
      const others = TEAMS.filter((t) => t.name !== team.name);
      opp = others[Math.floor(Math.random() * others.length)];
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
    if (mode === "local") { setPicker({ title: "Player 2: pick your team", current: undefined, onPick: (o) => startLocal(o, 0) }); return; }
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
      setVibMsg(ok ? "Vibration on. You should feel a buzz." : "Your phone or browser blocked vibration. Check Android settings: touch and vibration feedback on, battery saver off.");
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
    applyAmbient(screen === "game");
  }

  /* ----- render ----- */

  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const g0 = g.current;
  const inResult = ui === "result" || ui === "done";
  const taken = g0.turn === "you" ? hud.yourHist.length : hud.cpuHist.length;
  const kickLabel =
    versus(mode) ? `Round ${inResult ? taken : taken + 1} · ${mode === "local" ? (g0.turn === "you" ? "Player 1" : "Player 2") : g0.turn === "you" ? "your kick" : "their kick"}`
    : mode === "survival" ? `Shot ${inResult ? taken : taken + 1}`
    : `Shot ${Math.min(hud.yourHist.length + 1, TOTAL_SHOTS)} of ${TOTAL_SHOTS}`;
  const taker = `#${(g0.turn === "you" ? team : g0.cpuTeam).squad[g0.takerIdx].n}`;
  const hint =
    ui === "aim" ? (coarse ? "drag to aim, release to lock" : "click to lock your aim (arrow keys + space also work)")
    : ui === "power" ? (coarse ? "tap to stop the meter in the green" : "click to stop the meter in the green")
    : ui === "save" ? (coarse ? "tap where you think they'll shoot" : "click where you think they'll shoot")
    : ui === "wait" ? (mode === "local" ? "pass the phone" : g0.turn === "you" ? "waiting for your friend's dive..." : "waiting for your friend's shot...")
    : "";
  const dots = (hist: Outcome[]) =>
    Array.from({ length: Math.max(TOTAL_SHOTS, hist.length) }, (_, i) => (
      <span key={i} className={`dot ${hist[i] ? (hist[i] === "goal" ? "hit" : "miss") : ""}`} />
    ));
  const table = mode === "survival" ? scores.survival : null;
  const canVibrate = typeof navigator !== "undefined" && "vibrate" in navigator;
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const iosHint = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone;
  return (
    <main className="game">
      {lobby && (
        <Lobby
          lobby={lobby}
          team={team}
          joinCode={joinCode}
          onJoinCode={setJoinCode}
          onChangeTeam={() => setPicker({ title: "Your team", current: team.name, onPick: pickOnlineTeam })}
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
          <button className="tool menubtn" onClick={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }} aria-label="Back to menu"><Icon name="chevron-left" size={16} /> Menu</button>
          <h1 className="minilogo"><span>Penalty</span> <b>Shootout</b></h1>
          <div className="tools">
            <button className="tool sq" onClick={() => setHelp("menu")} aria-label="How to play"><Icon name="help-circle" size={18} /></button>
            {canVibrate && <button className="tool sq" onClick={toggleVib} aria-label={vib ? "Vibration on" : "Vibration off"}><Icon name={vib ? "vibrate" : "vibrate-off"} size={18} /></button>}
            <button className="tool sq" onClick={toggleMute} aria-label={mute ? "Unmute" : "Mute"}><Icon name={mute ? "volume-x" : "volume-2"} size={18} /></button>
          </div>
        </div>
        <div className="hud">
          {mode === "worldcup" && <div className="roundbar"><Cup size={24} /> {ROUNDS[cup.current.round]} · vs {g0.cpuTeam.name}</div>}
          {versus(mode) ? (
            <div className="vs">
              <div className="vsrow"><span className="who">{mode === "local" ? "Player 1" : "You"}</span><b>{hud.you}</b><span className="dots">{dots(hud.yourHist)}</span></div>
              <div className="vsrow"><span className="who">{mode === "worldcup" ? g0.cpuTeam.name : mode === "online" ? "Friend" : mode === "local" ? "Player 2" : "CPU"}</span><b>{hud.cpu}</b><span className="dots">{dots(hud.cpuHist)}</span></div>
            </div>
          ) : mode === "survival" ? (
            <span className="score">Streak: {hud.you} · Best: {scores.survival[0]?.s ?? 0}</span>
          ) : (
            <>
              <span className="score">Score: {hud.you} / {TOTAL_SHOTS}</span>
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
            aria-label="Penalty pitch. Click to aim, then click again to stop the power meter and shoot."
          />
          {pass && (
            <div className="pass" role="dialog" aria-live="polite">
              <h2>{pass.title}</h2>
              <p>{pass.sub}</p>
              <button className="restart big" onClick={pass.go}>{pass.btn}</button>
            </div>
          )}
          {tip && !finish && (
            <div className="tip" aria-hidden="true">
              <span className="ring" />
              <p>Touch the pitch to aim, then touch again to shoot</p>
            </div>
          )}
          {banner && <div className={`banner ${banner.tone}`}>{banner.text}</div>}
          {finish && (
            <div className={`overlay ${finish.trophy ? "champ" : ""}`}>
              {finish.trophy && <Celebration team={team} />}
              <h2>{finish.title}</h2>
              <p>{finish.detail}</p>
              {finish.newBest && <p className="best">New high score!</p>}
              {mode === "online" && rematch === "them" && <p className="best">Your friend wants a rematch!</p>}
              {table && <ScoreTable list={table} />}
              {mode === "vs" && <p className="record">{scores.vs.w} {scores.vs.w === 1 ? "win" : "wins"} · {scores.vs.l} {scores.vs.l === 1 ? "loss" : "losses"}</p>}
              <div className="row">
                {finish.next
                  ? <button className="restart" onClick={() => startGame(true)}>{finish.next} <Icon name="arrow-right" size={18} /></button>
                  : mode === "local"
                    ? (
                      <>
                        <button className="restart" onClick={() => startLocal(local.current.opp ?? TEAMS[1], local.current.round + 1)}>Rematch</button>
                        <button className="tool" onClick={changeLocalTeams}>Change teams</button>
                      </>
                    )
                  : mode === "online"
                    ? finish.title !== "Friend left" && (
                      <>
                        <button className="restart" disabled={rematch === "me"} onClick={askRematch}>{rematch === "me" ? "Waiting for friend..." : rematch === "them" ? "Accept rematch" : "Rematch"}</button>
                        <button className="tool" onClick={() => setPicker({ title: "Change team", current: team.name, onPick: pickOnlineTeam })}>Change team</button>
                      </>
                    )
                    : <button className="restart" onClick={() => startGame()}>{mode === "worldcup" ? "New tournament" : "Play again"}</button>}
                <button className="tool" onClick={() => { if (mode === "online") closeRoom(); setPass(null); setScreen("menu"); }}>Menu</button>
              </div>
            </div>
          )}
        </div>

        <div className="curve" role="group" aria-label="Shot curve">
          {([-1, 0, 1] as const).map((c) => (
            <button key={c} className={curve === c ? "on" : ""} onClick={() => chooseCurve(c)}>
              {c === -1 ? <><Icon name="corner-up-left" size={16} /> Swerve left</> : c === 1 ? <>Swerve right <Icon name="corner-up-right" size={16} /></> : "Straight"}
            </button>
          ))}
        </div>

        {vibMsg && <p className="vibmsg" role="status">{vibMsg}</p>}
        <p className="hint">{!finish ? `${kickLabel} (${taker})${hint ? `: ${hint}` : ""}` : ""}</p>

        {keeperLabel && versus(mode) && <p className="keepertype"><Icon name="shield" size={14} /> Keeper: {keeperLabel}</p>}
        <p className="tipline"><Icon name="zap" size={14} /> {TIPS[hud.yourHist.length % TIPS.length]}</p>
      </div>
    </main>
  );
}
