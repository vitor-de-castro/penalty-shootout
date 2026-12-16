// Online play for two phones, with no server of our own: a direct browser-to-browser (WebRTC)
// connection. PeerJS's free public service only introduces the two players to each other,
// then every move travels directly between them. The library is loaded only when needed.
export type Msg =
  | { t: "hello"; team: string; name?: string }
  | { t: "dive"; k: number; i: number }
  | { t: "shot"; k: number; tx: number; ty: number; power: number; curve: number; flight: number; chip?: boolean; outcome: string; i: number }
  | { t: "rematch" }
  | { t: "team"; team: string }
  | { t: "bye" };

export interface Room { code: string; host: boolean; send: (m: Msg) => void; close: () => void }
export interface Handlers { onOpen: () => void; onMsg: (m: Msg) => void; onClose: () => void; onError: (why: string) => void }

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const newCode = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
const peerId = (code: string) => `penalty-shootout-${code}`;

type PeerCtor = new (id?: string, opts?: object) => {
  on: (ev: string, cb: (...a: never[]) => void) => void;
  connect: (id: string, opts?: object) => Conn;
  destroy: () => void;
};
interface Conn { on: (ev: string, cb: (...a: never[]) => void) => void; send: (d: unknown) => void; close: () => void; open: boolean }

async function loadPeer(): Promise<{ Peer: PeerCtor; cfg: object }> {
  const mod = (await import("peerjs")) as unknown as { Peer: PeerCtor };
  const cfg = (window as unknown as { __psPeer?: object }).__psPeer ?? {}; // only used by automated tests
  return { Peer: mod.Peer, cfg };
}

export async function hostRoom(code: string, h: Handlers): Promise<Room> {
  const { Peer, cfg } = await loadPeer();
  const peer = new Peer(peerId(code), cfg);
  let conn: Conn | null = null;
  let closed = false;
  const room: Room = {
    code, host: true,
    send: (m) => { if (conn?.open) conn.send(m); },
    close: () => { closed = true; try { conn?.close(); } catch { /* already closed */ } peer.destroy(); },
  };
  peer.on("error", ((e: { type?: string }) => { if (!closed) h.onError(e?.type === "unavailable-id" ? "taken" : "Could not reach the matchmaking service. Check your connection and try again."); }) as never);
  peer.on("connection", ((c: Conn) => {
    if (conn) { c.close(); return; } // one friend only
    conn = c;
    c.on("open", (() => h.onOpen()) as never);
    c.on("data", ((d: Msg) => h.onMsg(d)) as never);
    c.on("close", (() => { if (!closed) h.onClose(); }) as never);
  }) as never);
  await new Promise<void>((res, rej) => {
    peer.on("open", (() => res()) as never);
    peer.on("error", ((e: { type?: string }) => rej(new Error(e?.type === "unavailable-id" ? "taken" : "network"))) as never);
  });
  return room;
}

export async function joinRoom(code: string, h: Handlers): Promise<Room> {
  const { Peer, cfg } = await loadPeer();
  const peer = new Peer(undefined, cfg);
  let conn: Conn | null = null;
  let closed = false;
  let connected = false;
  const room: Room = {
    code, host: false,
    send: (m) => { if (conn?.open) conn.send(m); },
    close: () => { closed = true; try { conn?.close(); } catch { /* already closed */ } peer.destroy(); },
  };
  peer.on("error", ((e: { type?: string }) => {
    if (closed) return;
    h.onError(e?.type === "peer-unavailable" ? "No room with that code. Check it and try again." : "Could not reach the matchmaking service. Check your connection and try again.");
  }) as never);
  peer.on("open", (() => {
    conn = peer.connect(peerId(code), { reliable: true });
    conn.on("open", (() => { connected = true; h.onOpen(); }) as never);
    conn.on("data", ((d: Msg) => h.onMsg(d)) as never);
    conn.on("close", (() => { if (!closed) h.onClose(); }) as never);
    window.setTimeout(() => { if (!connected && !closed) h.onError("Could not connect to your friend. Some mobile networks block direct connections: try Wi-Fi on both phones."); }, 15000);
  }) as never);
  return room;
}
