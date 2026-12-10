/* Cel-shaded edges for the players: a thin dark outline, a soft shade on the right and bottom edges,
   and an edge light on the left and top. Each player is drawn into a small buffer first so the
   effects only touch the player (not the pitch behind). */

const make = () => document.createElement("canvas");
const bufs = { src: make(), tint: make(), out: make() };

// the strength of the effects, in canvas pixels
const OUTLINE_R = 1.0, OUTLINE_A = 0.55;
const SHADE = { dx: -3.2, dy: -1.2, a: 0.2 };
const LIGHT = { dx: 2.4, dy: 1.6, a: 0.2 };

function size(c: HTMLCanvasElement, w: number, h: number) {
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const q = c.getContext("2d")!;
  q.setTransform(1, 0, 0, 1, 0, 0);
  q.globalCompositeOperation = "source-over";
  q.globalAlpha = 1;
  q.clearRect(0, 0, c.width, c.height);
  return q;
}

/** A copy of the buffer's shape in one flat colour. */
function silhouette(into: HTMLCanvasElement, from: HTMLCanvasElement, w: number, h: number, colour: string) {
  const q = size(into, w, h);
  q.drawImage(from, 0, 0, w, h, 0, 0, w, h);
  q.globalCompositeOperation = "source-in";
  q.fillStyle = colour;
  q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = "source-over";
  return q;
}

/**
 * Draws a player with cel-shaded edges. (bx, by, bw, bh) is a box around the player in the
 * current drawing coordinates. `draw` must draw the player in those same coordinates.
 */
export function withCel(ctx: CanvasRenderingContext2D, bx: number, by: number, bw: number, bh: number, draw: (c: CanvasRenderingContext2D) => void) {
  const w = Math.ceil(bw), h = Math.ceil(bh);
  const s = size(bufs.src, w, h);
  s.setTransform(1, 0, 0, 1, -bx, -by);
  draw(s);
  s.setTransform(1, 0, 0, 1, 0, 0);

  const o = size(bufs.out, w, h);
  // 1. dark outline: the silhouette drawn a little way around the player
  silhouette(bufs.tint, bufs.src, w, h, `rgba(3,16,9,${OUTLINE_A})`);
  for (let a = 0; a < 8; a++) o.drawImage(bufs.tint, 0, 0, w, h, Math.cos((a / 8) * Math.PI * 2) * OUTLINE_R, Math.sin((a / 8) * Math.PI * 2) * OUTLINE_R, w, h);
  // 2. the player
  o.drawImage(bufs.src, 0, 0, w, h, 0, 0, w, h);
  // 3. shade on the right and bottom edges, light on the left and top edges
  for (const [e, colour] of [[SHADE, `rgba(5,10,40,${SHADE.a})`], [LIGHT, `rgba(255,255,255,${LIGHT.a})`]] as const) {
    const t = silhouette(bufs.tint, bufs.src, w, h, colour);
    t.globalCompositeOperation = "destination-out";
    t.drawImage(bufs.src, 0, 0, w, h, e.dx, e.dy, w, h);
    t.globalCompositeOperation = "source-over";
    o.drawImage(bufs.tint, 0, 0, w, h, 0, 0, w, h);
  }
  ctx.drawImage(bufs.out, 0, 0, w, h, bx, by, w, h);
}
