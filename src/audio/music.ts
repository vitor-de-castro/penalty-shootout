import { ac, audioContext, noiseBuffer } from "./sound";

/* ---------- retro menu music: a little 8-bit loop, all synthesised ---------- */

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const BEAT = 0.19; // seconds per eighth note
export const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]; // C, Am, F, G
export const BASS = [36, 33, 29, 31];
export const N = null;
export const MELODY: (number | null)[][] = [
  [76, 76, 79, N, 76, 74, 72, N], [72, 72, 76, N, 74, 72, 69, N], [69, 69, 72, N, 69, 72, 77, N], [79, N, 77, 76, 74, N, N, N],
  [79, 79, 84, N, 83, 79, 76, N], [76, 76, 81, N, 79, 76, 72, N], [77, 77, 81, N, 84, 81, 77, N], [74, 76, 77, 79, 83, N, N, N],
];

export function chip(c: AudioContext, bus: GainNode, freq: number, at: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.setValueAtTime(vol * 0.8, at + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(bus);
  osc.start(at);
  osc.stop(at + dur + 0.03);
}

export function hit(c: AudioContext, bus: GainNode, at: number, dur: number, vol: number, freq: number) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(at);
}

export const music = {
  bus: null as GainNode | null,
  timer: 0,
  step: 0,
  next: 0,
  playing: false,
  start() {
    const c = ac();
    if (!c || this.playing) return;
    if (!this.bus) { this.bus = c.createGain(); this.bus.connect(c.destination); }
    this.bus.gain.cancelScheduledValues(c.currentTime);
    this.bus.gain.setValueAtTime(0.0001, c.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(0.45, c.currentTime + 0.8);
    this.playing = true;
    this.step = 0;
    this.next = c.currentTime + 0.08;
    this.timer = window.setInterval(() => this.pump(), 80);
    this.pump();
  },
  stop() {
    if (!this.playing) return;
    this.playing = false;
    window.clearInterval(this.timer);
    const c = audioContext();
    if (c && this.bus) {
      const g = this.bus.gain;
      g.cancelScheduledValues(c.currentTime);
      g.setValueAtTime(Math.max(g.value, 0.0001), c.currentTime);
      g.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
    }
  },
  // schedule the next notes a little ahead of time so the beat stays steady
  pump() {
    const c = audioContext();
    if (!c || !this.bus) return;
    while (this.next < c.currentTime + 0.35) {
      this.note(c, this.bus, this.step, this.next);
      this.next += BEAT;
      this.step = (this.step + 1) % 64;
    }
  },
  note(c: AudioContext, bus: GainNode, step: number, at: number) {
    const bar = Math.floor(step / 8);
    const i = step % 8;
    const chord = CHORDS[bar % 4];
    const lead = MELODY[bar][i];
    if (lead !== null) {
      const long = MELODY[bar][(i + 1) % 8] === null;
      chip(c, bus, mtof(lead), at, BEAT * (long ? 1.9 : 0.9), "square", 0.09);
    }
    chip(c, bus, mtof(chord[[0, 1, 2, 1, 0, 1, 2, 1][i]] + 12), at, BEAT * 0.55, "square", 0.03); // arpeggio
    if (i % 2 === 0) chip(c, bus, mtof(BASS[bar % 4] + (i % 4 === 0 ? 0 : 12)), at, BEAT * 1.6, "triangle", 0.24); // bass
    if (i === 0 || i === 4) chip(c, bus, 150, at, 0.12, "sine", 0.4, 45); // kick
    if (i === 2 || i === 6) hit(c, bus, at, 0.09, 0.14, 1500); // snare
    if (i % 2 === 1) hit(c, bus, at, 0.03, 0.05, 7000); // hi-hat
  },
};
