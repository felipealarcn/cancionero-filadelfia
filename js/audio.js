// Metrónomo y pads de fondo con WebAudio (sin archivos de sonido).
import { padFrequencies } from './chords.js';
import { notasDe } from './diagramas.js';

let ctx;
/** iPhone: 'playback' suena aunque esté en silencio, pero bloquea el micrófono; el afinador pide 'play-and-record'. */
export const modoAudio = (tipo) => { try { if (navigator.audioSession) navigator.audioSession.type = tipo; } catch {} };
export const audioCtx = () => {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    modoAudio('playback');
  }
  return ctx;
};
export const reanudarAudio = () => { if (ctx && ctx.state !== 'running') ctx.resume?.().catch(() => {}); };

export class Metronome {
  constructor() { this.bpm = 72; this.beats = 4; this.running = false; this.onBeat = null; this._n = 0; }
  start() {
    const c = audioCtx(); c.resume?.();
    clearInterval(this._timer);
    this.running = true; this._n = 0; this._next = c.currentTime + 0.05;
    this._timer = setInterval(() => this._tick(), 25);
  }
  _tick() {
    const c = audioCtx();
    if (this._next < c.currentTime) this._next = c.currentTime + 0.03; // si se atrasó, no recupera los golpes de una vez
    while (this._next < c.currentTime + 0.12) {
      const accent = this._n % this.beats === 0;
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = accent ? 1500 : 1000; o.type = 'square';
      g.gain.setValueAtTime(0.0001, this._next);
      g.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.2, this._next + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, this._next + 0.05);
      o.connect(g).connect(c.destination); o.start(this._next); o.stop(this._next + 0.06);
      const n = this._n, when = (this._next - c.currentTime) * 1000;
      setTimeout(() => this.running && this.onBeat?.(n % this.beats, accent), Math.max(0, when));
      this._next += 60 / this.bpm; this._n++;
    }
  }
  stop() { this.running = false; clearInterval(this._timer); }
  setBpm(b) { this.bpm = Math.min(240, Math.max(30, Math.round(b))); }
}

export class TapTempo {
  constructor() { this.t = []; }
  tap() {
    const n = performance.now();
    if (this.t.length && n - this.t[this.t.length - 1] > 2000) this.t = [];
    this.t.push(n); this.t = this.t.slice(-6);
    if (this.t.length < 2) return null;
    const d = (this.t[this.t.length - 1] - this.t[0]) / (this.t.length - 1);
    return Math.round(60000 / d);
  }
}

/** Pad: acorde suave sostenido en la tónica; al cambiar de tono hace cruce suave. */
export class Pad {
  constructor() { this.cur = null; this.volume = 0.5; this.key = null; }
  _make(key) {
    const c = audioCtx();
    const out = c.createGain(); out.gain.value = 0.0001;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4;
    lp.connect(out); out.connect(c.destination);
    const oscs = [];
    padFrequencies(key).forEach((f, i) => {
      [-5, 5].forEach((det) => {
        const o = c.createOscillator(); o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
        const g = c.createGain(); g.gain.value = i === 0 ? 0.5 : 0.18;
        o.connect(g).connect(lp); o.start(); oscs.push(o);
      });
    });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 250;
    lfo.connect(lg).connect(lp.frequency); lfo.start(); oscs.push(lfo);
    return { out, oscs };
  }
  start(key, fade = 2.5) {
    const c = audioCtx(); c.resume?.();
    if (this.key === key && this.cur) return;
    const old = this.cur;
    this.key = key; this.cur = this._make(key);
    const t = c.currentTime;
    this.cur.out.gain.setValueAtTime(0.0001, t);
    this.cur.out.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.volume * 0.5), t + fade);
    if (old) this._release(old, fade);
  }
  _release(p, fade) {
    const c = audioCtx(), t = c.currentTime;
    p.out.gain.cancelScheduledValues(t); p.out.gain.setValueAtTime(Math.max(0.0001, p.out.gain.value), t);
    p.out.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    setTimeout(() => p.oscs.forEach((o) => { try { o.stop(); } catch {} }), fade * 1000 + 100);
  }
  setVolume(v) {
    this.volume = v;
    if (this.cur) this.cur.out.gain.setTargetAtTime(Math.max(0.0002, v * 0.5), audioCtx().currentTime, 0.2);
  }
  stop(fade = 1.5) { if (this.cur) this._release(this.cur, fade); this.cur = null; this.key = null; }
  get on() { return !!this.cur; }
}

/** Hace sonar un acorde una vez, para saber si es ese. */
export function sonarAcorde(nombre) { try { sonar(nombre); } catch (e) { console.warn('Sin sonido', e); } } // sin audio igual se puede elegir
function sonar(nombre) {
  const n = notasDe(nombre); if (!n) return;
  const c = audioCtx(); c.resume?.();
  const midi = [n.root, ...n.pcs.filter((p) => p !== n.root).map((p) => (p < n.root ? p + 12 : p)), n.root + 12].map((p) => p + 48);
  if (n.bass != null && n.bass !== n.root) midi.unshift(n.bass + 36);
  midi.forEach((m, i) => {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.02 + i * 0.025;
    o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.5);
  });
}
