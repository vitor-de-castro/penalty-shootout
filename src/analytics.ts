// Anonymous, cookie-free visit and event counts using GoatCounter (https://www.goatcounter.com).
// It stays completely off until a site code is set, and it respects "Do Not Track".
//
// To switch it on: create a free GoatCounter site, then set the environment variable
// VITE_GOATCOUNTER to the site code (the part before ".goatcounter.com") and rebuild.

interface GoatCounter { count: (o: { path: string; title?: string; event?: boolean }) => void }

const SITE = ((import.meta.env.VITE_GOATCOUNTER as string | undefined) ?? "").trim();
const DNT = typeof navigator !== "undefined" && navigator.doNotTrack === "1";

/** True when counting is switched on, so the game can tell people about it. */
export const analyticsEnabled = SITE !== "" && !DNT;

let ready = false;
const queue: string[] = [];

const send = (name: string) => {
  const gc = (window as Window & { goatcounter?: GoatCounter }).goatcounter;
  gc?.count({ path: name, title: name, event: true });
};

/** Load the counter script. Call once when the app starts. */
export function initAnalytics() {
  if (!analyticsEnabled || typeof document === "undefined") return;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://gc.zgo.at/count.js";
  script.dataset.goatcounter = `https://${SITE}.goatcounter.com/count`;
  script.onload = () => {
    ready = true;
    for (const name of queue.splice(0)) send(name);
  };
  document.head.appendChild(script);
}

/** Count one thing that happened, for example "start/vs" or "finish/worldcup/win". */
export function track(name: string) {
  if (!analyticsEnabled) return;
  if (ready) send(name);
  else queue.push(name);
}
