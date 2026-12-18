import { useLayoutEffect } from "react";

const px = (n: number) => `${n}px`;

/**
 * Runs while a game is on screen. It never resizes the pitch. It
 *  1. spends whatever vertical room is left on the screen as air between the buttons and the text below
 *     (--hintH reserves the status line, --tipgap pushes the tip down), and
 *  2. stops the page from scrolling or bouncing (pull-to-refresh), but only when everything fits.
 */
export function useFitStage(active: boolean, page: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const reset = () => { root.classList.remove("playing"); root.style.removeProperty("--hintH"); root.style.removeProperty("--tipgap"); };
    const check = () => {
      const p = page.current;
      if (!active || !p) { reset(); return; }
      const viewH = window.visualViewport?.height ?? window.innerHeight;
      root.style.setProperty("--hintH", "0px");
      root.style.setProperty("--tipgap", "0px");
      const base = p.offsetHeight;                      // the page with no extra air
      let slack = viewH - base - 6;
      const hintH = slack >= 46 ? 36 : 0;               // keep the status line's space when there is room for it
      slack -= hintH;
      const tipgap = Math.max(0, Math.min(14, Math.floor(slack * 0.4)));
      root.style.setProperty("--hintH", px(hintH));
      root.style.setProperty("--tipgap", px(tipgap));
      root.classList.toggle("playing", base + hintH + tipgap <= viewH + 1);
    };
    check();
    window.addEventListener("resize", check);
    window.visualViewport?.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    return () => {
      window.removeEventListener("resize", check);
      window.visualViewport?.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
      reset();
    };
  });
}
