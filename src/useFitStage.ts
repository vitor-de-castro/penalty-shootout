import { useLayoutEffect } from "react";

/**
 * While a game is on screen, stop the page from scrolling or bouncing (pull-to-refresh, overscroll),
 * but only when the whole page already fits the screen. It never resizes anything, so the pitch
 * keeps the width it has and cannot change size during a match.
 */
export function useFitStage(active: boolean, page: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const check = () => {
      const p = page.current;
      if (!active || !p) { root.classList.remove("playing"); return; }
      const viewH = window.visualViewport?.height ?? window.innerHeight;
      root.classList.toggle("playing", p.offsetHeight <= viewH + 1);
    };
    check();
    window.addEventListener("resize", check);
    window.visualViewport?.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    return () => {
      window.removeEventListener("resize", check);
      window.visualViewport?.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
      root.classList.remove("playing");
    };
  });
}
