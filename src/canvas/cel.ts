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

/** Renders one player pose with the cel effects into a fresh canvas. `draw` gets the context and where the player's anchor is. */
function render(bw: number, bh: number, ax: number, ay: number, draw: (c: CanvasRenderingContext2D, ax: number, ay: number) => void) {
  const w = Math.ceil(bw), h = Math.ceil(bh);
  const s = size(bufs.src, w, h);
  draw(s, ax, ay);

  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const o = out.getContext("2d")!;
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
  return out;
}

// Finished sprites, newest last. Building one costs a few milliseconds, drawing a cached one almost nothing,
// so each pose is built once and reused (poses are rounded to a few steps so they repeat).
const cache = new Map<string, HTMLCanvasElement>();
const MAX_SPRITES = 70;

/**
 * Draws a player with cel-shaded edges at (x, y). `key` must describe everything that changes how the
 * player looks (kit, pose...) except the position. `draw` must draw the player with its anchor at (ax, ay).
 */
export function clearCel() { cache.clear(); }

export function drawCel(
  ctx: CanvasRenderingContext2D, key: string, x: number, y: number, bw: number, bh: number, ax: number, ay: number,
  draw: (c: CanvasRenderingContext2D, ax: number, ay: number) => void,
) {
  let sprite = cache.get(key);
  if (sprite) { cache.delete(key); cache.set(key, sprite); } // keep recently used ones
  else {
    sprite = render(bw, bh, ax, ay, draw);
    cache.set(key, sprite);
    if (cache.size > MAX_SPRITES) cache.delete(cache.keys().next().value as string);
  }
  ctx.drawImage(sprite, Math.round(x - ax), Math.round(y - ay));
}
