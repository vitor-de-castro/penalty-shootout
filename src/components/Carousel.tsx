import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { t } from "../i18n";
import { Icon } from "./Icon";

export interface Slide { key: string; node: ReactNode }

// A row of cards you swipe (or use the arrows). The card in the middle is the chosen one.
export function Carousel({ slides, index, onChange, label, size }: {
  slides: Slide[]; index: number; onChange: (i: number) => void; label: string; size: "sm" | "md" | "lg" | "df";
}) {
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const centre = (i: number, smooth: boolean) => {
    const el = box.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2, behavior: "auto" }); void smooth; // jump straight there: animated scrolling felt slow
  };
  const nearest = () => {
    const el = box.current!;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0, bd = Infinity;
    Array.from(el.children).forEach((c, i) => {
      const h = c as HTMLElement;
      const d = Math.abs(h.offsetLeft + h.offsetWidth / 2 - mid);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  useLayoutEffect(() => { centre(index, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nearest() !== index) centre(index, true); }, [index]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // once the swipe has settled, the card in the middle becomes the choice
  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { const n = nearest(); if (n !== index) onChange(n); }, 40);
  };
  const go = (d: number) => onChange(Math.min(slides.length - 1, Math.max(0, index + d)));
  return (
    <div
      className="carousel"
      role="group"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } else if (e.key === "ArrowRight") { e.preventDefault(); go(1); } }}
    >
      <button className="arrow l" aria-label={t("previous")} disabled={index === 0} onClick={() => go(-1)}><Icon name="chevron-left" size={22} /></button>
      <div className={`track ${size}`} ref={box} onScroll={onScroll}>
        {slides.map((sl, i) => (
          <div key={sl.key} className={`slide ${i === index ? "on" : ""}`} aria-current={i === index} onClick={() => i !== index && onChange(i)}>
            {sl.node}
          </div>
        ))}
      </div>
      <button className="arrow r" aria-label={t("next")} disabled={index === slides.length - 1} onClick={() => go(1)}><Icon name="chevron-right" size={22} /></button>
      <div className="pips" aria-hidden="true">{slides.map((sl, i) => <i key={sl.key} className={i === index ? "on" : ""} />)}</div>
    </div>
  );
}
