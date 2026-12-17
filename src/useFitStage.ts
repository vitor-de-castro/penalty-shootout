import { useLayoutEffect, useRef } from "react";
import { CH, W } from "./game/constants";

/** Never shrink the pitch below this width (px); on very small screens the page may scroll instead. */
const MIN_WIDTH = 240;

/**
 * While a game is on screen, shrink the pitch just enough for the whole page to fit the viewport, so
 * nothing scrolls during play. If it would have to get smaller than MIN_WIDTH, scrolling stays on.
 */
export function useFitStage(active: boolean, page: React.RefObject<HTMLElement | null>, stage: React.RefObject<HTMLElement | null>) {
  const maxChrome = useRef(0); // the page only ever gets taller during a game, so the pitch never grows back and jumps
  useLayoutEffect(() => {
    const root = document.documentElement;
    const fit = (e?: Event) => {
      if (e) maxChrome.current = 0; // the window changed size: measure again
      const p = page.current, s = stage.current;
      if (!active || !p || !s) { root.classList.remove("playing"); maxChrome.current = 0; if (s) s.style.maxWidth = ""; return; }
      const viewH = window.visualViewport?.height ?? window.innerHeight;
      const canvas = s.querySelector("canvas");
      maxChrome.current = Math.max(maxChrome.current, p.offsetHeight - (canvas?.offsetHeight ?? s.offsetHeight)); // everything on the page except the pitch itself
      const chrome = maxChrome.current;
      const avail = p.clientWidth - 2 * parseFloat(getComputedStyle(p).paddingLeft || "0");
      const ratio = canvas && canvas.height ? canvas.width / canvas.height : W / CH; // narrow phones crop the sides of the pitch
      const want = Math.floor((viewH - chrome - 1) * ratio);
      const width = Math.max(Math.min(MIN_WIDTH, avail), Math.min(avail, want));
      const next = width >= avail ? "" : `${width}px`;
      if (s.style.maxWidth !== next) s.style.maxWidth = next;
      const fits = p.offsetHeight <= viewH + 1;
      root.classList.toggle("playing", fits);
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    window.addEventListener("orientationchange", fit);
    return () => {
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
      window.removeEventListener("orientationchange", fit);
      root.classList.remove("playing");
    };
  });
}
