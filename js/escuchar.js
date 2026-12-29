// Oír los acordes de una canción: suena el acompañamiento, en el tono que se está viendo.
// La app sabe qué acorde va en cada sílaba, pero no cuánto dura: cada uno ocupa un compás (o medio).
import { notasDe } from './diagramas.js';
import { audioCtx } from './audio.js';

/** Acordes del cuadro (armado con las repeticiones completas), en el orden en que se cantan.
 *  `n` es el lugar del acorde dentro de su parte, para marcarlo en pantalla. */
export function pasos(chart) {
  const out = [];
  for (const sec of chart.sections) {
    let n = 0;
    for (const l of sec.lines) for (const s of l.segs || []) {
      if (!s.chord?.trim()) continue;
      const nombre = s.chord.trim();
      if (notasDe(nombre)) out.push({ idx: sec.idx, label: sec.label, n, nombre });
      n++;
    }
  }
  return out;
}

/** Notas MIDI de un acorde: el bajo aparte, abajo, y la tríada en la octava central. */
export function voces(nombre) {
  const a = notasDe(nombre);
  if (!a) return null;
  const altas = a.pcs.map((pc) => 48 + a.root + ((pc - a.root + 12) % 12));
  return { bajo: 36 + (a.bass ?? a.root), altas };
}

function nota(c, salida, midi, t, fuerza, largo) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(fuerza, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
  g.connect(salida);
  // Fundamental y un poco de octava: se oye parecido a un piano eléctrico, también en el parlante del teléfono.
  [['triangle', f, 1], ['sine', f * 2, 0.25]].forEach(([tipo, hz, peso]) => {
    const o = c.createOscillator(), p = c.createGain();
    o.type = tipo; o.frequency.value = hz; p.gain.value = peso;
    o.connect(p).connect(g); o.start(t); o.stop(t + largo + 0.05);
  });
}

export class Oidor {
  /** lista(): los pasos de ahora (si cambia el tono, el siguiente acorde ya sale transpuesto). */
  constructor({ lista, bpm, tiempos, alSonar, alTerminar }) {
    Object.assign(this, { lista, bpm, tiempos, alSonar, alTerminar });
    this.medio = false; this.i = 0; this.running = false; this._avisos = [];
  }
  start(desde = 0) {
    const c = audioCtx(); c.resume?.();
    this.stop();
    this.salida = c.createGain(); this.salida.gain.value = 0.9; this.salida.connect(c.destination);
    this.running = true; this.i = desde; this._next = c.currentTime + 0.08;
    this._timer = setInterval(() => this._tick(), 25);
    this._tick();
  }
  _tick() {
    const c = audioCtx();
    if (this._next < c.currentTime) this._next = c.currentTime + 0.05;
    while (this.running && this._next < c.currentTime + 0.15) {
      const lista = this.lista(), paso = lista[this.i];
      if (!paso) { // se acabó: se deja sonar el último
        clearInterval(this._timer);
        this._avisos.push(setTimeout(() => { this.running = false; this.alTerminar?.(); }, (this._next - c.currentTime) * 1000));
        return;
      }
      const pulso = 60 / this.bpm, n = Math.max(1, this.medio ? Math.round(this.tiempos / 2) : this.tiempos);
      const v = voces(paso.nombre);
      nota(c, this.salida, v.bajo, this._next, 0.22, pulso * n);
      for (let k = 0; k < n; k++) v.altas.forEach((m) => nota(c, this.salida, m, this._next + k * pulso, k ? 0.04 : 0.09, k ? pulso * 0.9 : pulso * 1.6));
      this._avisos.push(setTimeout(() => this.running && this.alSonar?.(paso), Math.max(0, (this._next - c.currentTime) * 1000)));
      this._next += pulso * n; this.i++;
    }
  }
  stop() {
    this.running = false; clearInterval(this._timer);
    this._avisos.forEach(clearTimeout); this._avisos = [];
    const s = this.salida; this.salida = null;
    if (!s) return;
    s.gain.setTargetAtTime(0.0001, audioCtx().currentTime, 0.03);
    setTimeout(() => s.disconnect(), 300);
  }
}
