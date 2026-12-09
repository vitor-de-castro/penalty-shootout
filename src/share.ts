import { FLAG_CODES } from "./components/TeamParts";
import type { Finish, Outcome } from "./game/types";
import { t, teamName } from "./i18n";

const loadFlag = (team: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `/flags/${FLAG_CODES[team]}.svg`;
  });

const colour = (o: Outcome | undefined) => (o === undefined ? "#1c3a2a" : o === "goal" ? "#22c55e" : o === "saved" ? "#f97316" : "#ef4444");

/** Draws the result as a 1080 x 1350 picture that can be posted anywhere. */
export async function makeShareCard(f: Finish): Promise<Blob> {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  try { await document.fonts.load('italic 100px "Anton"'); } catch { /* fall back to the system font */ }
  const display = '"Anton", Impact, "Arial Narrow Bold", system-ui, sans-serif';

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0e3b22"); bg.addColorStop(1, "#06190f");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // pitch stripes
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.05)"; ctx.fillRect(0, i * 150, W, 150); }
  ctx.strokeStyle = "#facc15"; ctx.lineWidth = 8; ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.textAlign = "center";
  ctx.font = `italic 120px ${display}`;
  ctx.lineJoin = "round"; ctx.lineWidth = 14; ctx.strokeStyle = "#04120a"; ctx.fillStyle = "#fff";
  ctx.strokeText("PENALTY", W / 2, 190); ctx.fillText("PENALTY", W / 2, 190);
  ctx.fillStyle = "#facc15";
  ctx.strokeText("SHOOTOUT", W / 2, 320); ctx.fillText("SHOOTOUT", W / 2, 320);

  // headline
  ctx.fillStyle = "#f1f5f1";
  ctx.font = `64px ${display}`;
  ctx.fillText(f.title.toUpperCase(), W / 2, 430);

  // flags and score
  const [mine, theirs] = await Promise.all([loadFlag(f.myTeam), loadFlag(f.theirTeam)]);
  const flagW = 250, flagH = 188, fy = 500;
  const drawFlag = (img: HTMLImageElement | null, x: number) => {
    ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(x - 4, fy - 4, flagW + 8, flagH + 8);
    if (img) ctx.drawImage(img, x, fy, flagW, flagH);
  };
  if (f.versus) {
    drawFlag(mine, 70); drawFlag(theirs, W - 70 - flagW);
    ctx.fillStyle = "#fff"; ctx.font = `230px ${display}`;
    ctx.fillText(`${f.you}-${f.cpu}`, W / 2, 690);
  } else {
    drawFlag(mine, W / 2 - flagW / 2);
    ctx.fillStyle = "#fff"; ctx.font = `200px ${display}`;
    ctx.fillText(String(f.you), W / 2, 960);
  }
  ctx.font = "bold 34px system-ui, sans-serif"; ctx.fillStyle = "#cfe7d6";
  if (f.versus) {
    ctx.fillText(teamName(f.myTeam), 70 + flagW / 2, fy + flagH + 50);
    ctx.fillText(teamName(f.theirTeam), W - 70 - flagW / 2, fy + flagH + 50);
  } else ctx.fillText(teamName(f.myTeam), W / 2, fy + flagH + 50);

  // kick by kick
  const rows: [string, Outcome[]][] = f.versus ? [[t("cardMe"), f.yourHist], [f.themLabel, f.cpuHist]] : f.cpuHist.length === 0 && f.yourHist.length <= 5 ? [[t("cardMe"), f.yourHist]] : [];
  const n = Math.max(5, ...rows.map((r) => r[1].length));
  const gap = Math.min(110, 700 / n);
  let y = f.versus ? 880 : 1040;
  for (const [label, hist] of rows) {
    ctx.textAlign = "left"; ctx.fillStyle = "#e5f2e9"; ctx.font = "bold 36px system-ui, sans-serif";
    ctx.fillText(label, 110, y + 13);
    for (let i = 0; i < n; i++) {
      const x = 330 + i * gap;
      ctx.fillStyle = colour(hist[i]);
      ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
      if (hist[i]) {
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 8; ctx.lineCap = "round"; ctx.beginPath();
        if (hist[i] === "goal") { ctx.moveTo(x - 14, y + 1); ctx.lineTo(x - 4, y + 12); ctx.lineTo(x + 15, y - 11); }
        else { ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 12, y + 12); ctx.moveTo(x + 12, y - 12); ctx.lineTo(x - 12, y + 12); }
        ctx.stroke();
      }
    }
    y += 100;
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15"; ctx.font = `110px ${display}`;
  ctx.fillText(t("cardCta").toUpperCase(), W / 2, 1180);
  ctx.fillStyle = "#e5f2e9"; ctx.font = "bold 42px system-ui, sans-serif";
  ctx.fillText(location.host, W / 2, 1255);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

export type ShareResult = "shared" | "copied" | "saved" | "cancelled";

/** Opens the phone's share sheet with the picture, falling back to the link, then a download. */
export async function shareResult(f: Finish): Promise<ShareResult> {
  const url = `${location.origin}/`;
  const text = `${f.shareText} ${url}`;
  try {
    const blob = await makeShareCard(f);
    const file = new File([blob], "penalty-shootout.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text, title: "Penalty Shootout" }); return "shared"; }
    if (navigator.share) { await navigator.share({ text: f.shareText, url, title: "Penalty Shootout" }); return "shared"; }
    try { await navigator.clipboard.writeText(text); return "copied"; } catch { /* no clipboard */ }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "penalty-shootout.png"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return "saved";
  } catch (e) {
    if ((e as Error).name === "AbortError") return "cancelled";
    try { await navigator.clipboard.writeText(text); return "copied"; } catch { return "cancelled"; }
  }
}
