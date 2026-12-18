import { live } from "../game/live";

/* ---------- sound (synthesised, no files) ---------- */

let actx: AudioContext | null = null;
let ambient: GainNode | null = null;

// Every effect goes through one bus, so "stop everything" is a single cut (the menu music has its own)
let bus: GainNode | null = null;
function sfxBus(c: AudioContext): GainNode {
  if (!bus) { bus = c.createGain(); bus.connect(c.destination); }
  return bus;
}
let cueSrc: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Silences every sound effect, the crowd murmur and any cheer still playing, immediately. */
export function stopAllSounds() {
  if (bus) { bus.gain.cancelScheduledValues(0); bus.gain.value = 0; bus.disconnect(); bus = null; }
  for (const node of [crowdSrc, fallbackSrc, cueSrc?.src]) { try { node?.stop(); } catch { /* already stopped */ } }
  crowdSrc = null; fallbackSrc = null; fallbackGain = null; ambient = null; ambientWanted = false; cueSrc = null;
}

export function ac(): AudioContext | null {
  if (!actx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    actx = new Ctor();
  }
  if (actx.state === "suspended") void actx.resume();
  return actx;
}

export function noiseBuffer(c: AudioContext, dur: number) {
  const buffer = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  const c = ac();
  if (!c || live.muted) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(sfxBus(c));
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function noise(dur: number, vol: number, filter: BiquadFilterType, freq: number, attack = 0.01, delay = 0) {
  const c = ac();
  if (!c || live.muted) return;
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(gain).connect(sfxBus(c));
  src.start(t);
}

// Real crowd recording (20 s, made seamless) that loops quietly under the match.
// It is fetched and decoded once, the first time a match starts; until then (or offline without it)
// a soft filtered-noise murmur plays instead. Looping runs on the audio thread, so it costs the game nothing.
const AMBIENT_GAIN = 0.32;
let crowdBuf: AudioBuffer | null = null;
let crowdLoading = false;
let crowdSrc: AudioBufferSourceNode | null = null;
let fallbackSrc: AudioBufferSourceNode | null = null;
let fallbackGain: GainNode | null = null;
let ambientWanted = false;

function startRecording(c: AudioContext) {
  if (!ambient || !crowdBuf || crowdSrc) return;
  crowdSrc = c.createBufferSource();
  crowdSrc.buffer = crowdBuf;
  crowdSrc.loop = true;
  crowdSrc.loopStart = 0.04; // skip the few silent milliseconds mp3 adds at both ends
  crowdSrc.loopEnd = crowdBuf.duration - 0.04;
  crowdSrc.connect(ambient);
  crowdSrc.start(0, 0.04);
}

// Short real crowd reactions: a cheer when a goal goes in, a groan when a kick does not score
const cues: Record<"goal" | "miss", AudioBuffer | null> = { goal: null, miss: null };
let cuesLoading = false;
function loadCues(c: AudioContext) {
  if (cuesLoading) return;
  cuesLoading = true;
  for (const name of ["goal", "miss"] as const) {
    fetch(`/sounds/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("no cue"))))
      .then((data) => c.decodeAudioData(data))
      .then((buf) => { cues[name] = buf; })
      .catch(() => { /* the synthesised sounds stay as the fallback */ });
  }
}
function playCue(name: "goal" | "miss", gain: number): boolean {
  const c = ac(), buf = cues[name];
  if (!c || !buf) return false;
  if (live.muted) return true;
  if (cueSrc) { // a new cheer or groan takes over: the previous one fades out quickly instead of masking it
    const old = cueSrc;
    old.gain.gain.cancelScheduledValues(c.currentTime);
    old.gain.gain.setValueAtTime(old.gain.gain.value, c.currentTime);
    old.gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.08);
    try { old.src.stop(c.currentTime + 0.1); } catch { /* already stopped */ }
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(sfxBus(c));
  src.start();
  cueSrc = { src, gain: g };
  src.onended = () => { if (cueSrc?.src === src) cueSrc = null; };
  return true;
}

function loadRecording(c: AudioContext) {
  loadCues(c);
  if (crowdBuf || crowdLoading) return;
  crowdLoading = true;
  fetch("/sounds/crowd-loop.mp3")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("no crowd file"))))
    .then((data) => c.decodeAudioData(data))
    .then((buf) => {
      crowdBuf = buf;
      if (fallbackSrc) { fallbackSrc.stop(); fallbackSrc.disconnect(); fallbackSrc = null; }
      if (ambientWanted) startRecording(c);
    })
    .catch(() => { crowdLoading = false; });
}

export function applyAmbient(on = true) {
  const c = ac();
  if (!c) return;
  ambientWanted = on;
  if (!ambient) {
    ambient = c.createGain();
    ambient.gain.value = 0;
    ambient.connect(sfxBus(c));
    loadRecording(c);
  }
  if (on && !crowdBuf) {
    // fallback murmur while the recording is still loading (or missing)
    if (!fallbackSrc) {
      fallbackSrc = c.createBufferSource();
      fallbackSrc.buffer = noiseBuffer(c, 3);
      fallbackSrc.loop = true;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 520;
      f.Q.value = 0.5;
      fallbackGain = c.createGain();
      fallbackGain.gain.value = 0.12;
      fallbackSrc.connect(f).connect(fallbackGain).connect(ambient);
      fallbackSrc.start();
    }
  } else if (crowdBuf && fallbackSrc) {
    fallbackSrc.stop();
    fallbackSrc.disconnect();
    fallbackSrc = null;
  }
  if (on && crowdBuf) startRecording(c);
  ambient.gain.setTargetAtTime(live.muted || !on ? 0 : AMBIENT_GAIN, c.currentTime, 0.4);
}

// A stadium roar made only of crowd-like noise (no synth tones): voices gliding
// upward, a low rumble, scattered shouts and applause
/** The opponent scores: the same crowd, but much quieter. */
export function roarSoft() {
  if (!playCue("goal", 0.42)) roar(0.3);
}

export function roar(strength: number) {
  if (playCue("goal", 0.5 + 0.5 * strength)) return;
  const c = ac();
  if (!c || live.muted) return;
  const t = c.currentTime;
  const dur = 1.0 + strength * 1.4;
  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.exponentialRampToValueAtTime(0.55 * strength, t + 0.14);
  master.gain.setValueAtTime(0.55 * strength, t + dur * 0.45);
  master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  master.connect(sfxBus(c));

  const layer = (from: number, to: number, q: number, vol: number) => {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
    bp.Q.value = q;
    const wobble = c.createGain();
    const curve = new Float32Array(60);
    for (let i = 0; i < curve.length; i++) curve[i] = (0.55 + Math.random() * 0.45) * vol;
    wobble.gain.setValueCurveAtTime(curve, t, dur);
    src.connect(bp).connect(wobble).connect(master);
    src.start(t);
  };
  layer(500, 780, 3, 0.55);   // "aaah"
  layer(1000, 1500, 3, 0.4);
  layer(1900, 2600, 2, 0.2);  // brightness

  // low rumble of stamping feet
  const rumble = c.createBufferSource();
  rumble.buffer = noiseBuffer(c, dur);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 170;
  const rg = c.createGain();
  rg.gain.value = 0.5;
  rumble.connect(lp).connect(rg).connect(master);
  rumble.start(t);

  // individual shouts
  for (let i = 0; i < 6; i++) noise(0.2 + Math.random() * 0.15, 0.16 * strength, "bandpass", 700 + Math.random() * 900, 0.03, Math.random() * dur * 0.6);
  // applause
  const claps = Math.round(26 * strength);
  for (let i = 0; i < claps; i++) noise(0.035, 0.09 * strength, "highpass", 1800, 0.002, 0.4 + Math.random() * dur);
}

export const sfx = {
  // Referee's pea whistle: ~2.9 kHz with the fast trill of the pea and some breath
  whistle() {
    const c = ac();
    if (!c || live.muted) return;
    const t = c.currentTime;
    const dur = 0.55;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
    out.gain.setValueAtTime(0.2, t + dur - 0.1);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const trill = c.createGain();
    trill.gain.value = 0.7;
    const lfo = c.createOscillator();
    lfo.frequency.value = 38;
    const lfoDepth = c.createGain();
    lfoDepth.gain.value = 0.3;
    lfo.connect(lfoDepth).connect(trill.gain);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 3000;
    bp.Q.value = 5;
    for (const f of [2880, 2915]) {
      const osc = c.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(2600, t);
      osc.frequency.linearRampToValueAtTime(f, t + 0.06);
      osc.frequency.linearRampToValueAtTime(f * 0.985, t + dur);
      osc.connect(bp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
    bp.connect(trill).connect(out).connect(sfxBus(c));
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    noise(dur, 0.05, "bandpass", 3300, 0.03);
  },
  kick() { noise(0.09, 0.5, "lowpass", 500); tone(160, 0.14, "sine", 0.5, 45); },
  net() { noise(0.35, 0.12, "bandpass", 1800, 0.01); tone(95, 0.14, "sine", 0.4, 55); },
  slap() { noise(0.07, 0.4, "bandpass", 1500); },
  bar() { tone(520, 0.6, "sine", 0.3, 420); tone(1040, 0.35, "triangle", 0.12); noise(0.06, 0.35, "bandpass", 1800); },
  post() { tone(1300, 0.5, "sine", 0.25, 1100); tone(2600, 0.3, "sine", 0.1); noise(0.05, 0.3, "bandpass", 3000); },
  // Disappointment: a deep, heavy groan from the crowd over a low falling drone and a thud
  sad() {
    if (playCue("miss", 0.9)) return;
    const c = ac();
    if (!c || live.muted) return;
    const t = c.currentTime;
    const dur = 2.3;
    // the crowd's groan, low and long
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(110, t + dur);
    bp.Q.value = 2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.2);
    g.gain.setValueAtTime(0.7, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(sfxBus(c));
    src.start(t);
    // a dark drone sinking underneath it (one note, not a tune)
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(116, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(41, t + dur);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(440, t);
    lp.frequency.exponentialRampToValueAtTime(100, t + dur);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.3, t + 0.15);
    og.gain.setValueAtTime(0.3, t + dur * 0.4);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp).connect(og).connect(sfxBus(c));
    osc.start(t + 0.05);
    osc.stop(t + dur + 0.05);
    // the heavy thud as the hope drops
    tone(95, 1.5, "sine", 0.6, 32);
    noise(0.12, 0.35, "lowpass", 180);
  },
  // Losing a shootout: a sad little chiptune, "wah, wah, wah, waaah", with a wobbly last note
  defeat() {
    const c = ac();
    if (!c || live.muted) return;
    const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    const start = 0.65; // after the final whistle
    const notes: [number, number, number][] = [[70, 0, 0.32], [69, 0.38, 0.32], [68, 0.76, 0.32], [67, 1.14, 1.6]]; // midi, offset, length
    notes.forEach(([midi, at, dur], i) => {
      const last = i === notes.length - 1;
      const t = c.currentTime + start + at;
      const f = mtof(midi);
      const out = c.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      out.gain.setValueAtTime(0.16, t + dur * 0.7);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      // the "wah": a low-pass filter that opens and closes on every note
      const wah = c.createBiquadFilter();
      wah.type = "lowpass";
      wah.Q.value = 6;
      wah.frequency.setValueAtTime(350, t);
      wah.frequency.exponentialRampToValueAtTime(2200, t + 0.1);
      wah.frequency.exponentialRampToValueAtTime(last ? 300 : 600, t + dur);
      wah.connect(out).connect(sfxBus(c));
      const wobble = c.createGain(); // vibrato depth, in cents
      wobble.gain.setValueAtTime(0, t);
      if (last) wobble.gain.linearRampToValueAtTime(35, t + 0.6);
      const lfo = c.createOscillator();
      lfo.frequency.value = 5.5;
      lfo.connect(wobble);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
      const voices: [number, number][] = [[f, 1], [f * Math.pow(2, -3 / 12), 0.5]]; // lead plus a minor third below
      for (const [freq, vol] of voices) {
        const osc = c.createOscillator();
        const v = c.createGain();
        v.gain.value = vol;
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, t);
        if (last) {
          osc.frequency.setValueAtTime(freq, t + 0.25);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + dur); // the last note sags
        }
        wobble.connect(osc.detune);
        osc.connect(v).connect(wah);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      }
      tone(f / 4, dur, "triangle", 0.12, undefined, start + at);
    });
  },
  // A very short happy jingle for your goals
  jingle() {
    const notes: [number, number][] = [[659.25, 0.08], [783.99, 0.08], [1046.5, 0.08], [1318.5, 0.3]];
    let at = 0.05;
    for (const [f, d] of notes) {
      tone(f, d * 1.8, "triangle", 0.16, undefined, at);
      tone(f, d * 1.8, "square", 0.035, undefined, at);
      at += d;
    }
  },
  // When you save a penalty: a similar happy jingle to the goal one, but lower and with a firm last note
  saveJingle() {
    const notes: [number, number][] = [[392, 0.07], [523.25, 0.07], [659.25, 0.07], [783.99, 0.32]];
    let at = 0.12; // just after the glove slap
    for (const [f, d] of notes) {
      tone(f, d * 1.9, "triangle", 0.17, undefined, at);
      tone(f, d * 1.9, "square", 0.03, undefined, at);
      at += d;
    }
    tone(196, 0.35, "triangle", 0.12, undefined, at - 0.32); // a warm low note under the last one
  },
  // Victory: a bright, bouncy little fanfare
  fanfare() {
    const melody: [number, number][] = [
      [523.25, 0.14], [659.25, 0.14], [783.99, 0.14], [1046.5, 0.28],
      [783.99, 0.14], [1046.5, 0.14], [1318.5, 0.8],
    ];
    let at = 0.5;
    let last = at;
    for (const [f, d] of melody) {
      tone(f, d * 1.7, "triangle", 0.18, undefined, at);
      tone(f, d * 1.7, "square", 0.04, undefined, at);
      last = at;
      at += d;
    }
    for (const f of [523.25, 659.25, 783.99, 1046.5]) tone(f, 1.1, "triangle", 0.09, undefined, last);
    tone(130.81, 1.2, "triangle", 0.2, undefined, last);
  },
  // `shootout` is true when a versus match is lost: that gets the sad tune, nothing else does
  end(win: boolean, shootout = false) {
    sfx.whistle();
    if (win) { roar(1); sfx.fanfare(); } else if (shootout) sfx.defeat(); // (a failed survival run already got the groan on its last kick)
  },
};

export const audioContext = (): AudioContext | null => actx;
export const hasAmbient = (): boolean => ambient !== null;
