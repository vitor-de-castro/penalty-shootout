import { useEffect, useRef } from "react";

import { drawBall } from "../canvas/ball";

export function HeroBall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath(); ctx.ellipse(48, 88, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawBall(ctx, 48, 48, 38, 0.5);
  }, []);
  return <canvas ref={ref} className="heroball" width={192} height={192} aria-hidden="true" />;
}
