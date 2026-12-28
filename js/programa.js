// El programa del culto: lo que pasa además de las canciones y quién lo hace. Funciones puras.
import { uid } from './chordpro.js';

export const MOMENTOS = ['Bienvenida', 'Oración', 'Lectura bíblica', 'Ofrenda', 'Prédica', 'Santa Cena', 'Testimonio', 'Anuncios', 'Oración final'];
const FINAL = 99; // «después de todas las canciones», aunque luego se agreguen más

const momento = (que, tras) => ({ id: uid(), que, tras, pid: '', nombre: '', detalle: '' });
/** El orden de un domingo normal, para partir de algo y cambiarlo. */
export const habitual = () => [momento('Bienvenida', 0), momento('Oración', 0), momento('Lectura bíblica', FINAL), momento('Ofrenda', FINAL), momento('Prédica', FINAL), momento('Anuncios', FINAL)];
export const nuevoMomento = (que = 'Oración') => momento(que, FINAL);

export const momentos = (l) => (Array.isArray(l?.programa) ? l.programa.filter((m) => m && m.id) : []);
/** El culto de corrido: las canciones (en el orden del servicio) con los momentos entre ellas. */
export function orden(l, canciones = l.items || []) {
  const m = momentos(l), n = canciones.length, r = [];
  for (let i = 0; i <= n; i++) {
    r.push(...m.filter((x) => Math.min(Math.max(x.tras || 0, 0), n) === i).map((x) => ({ m: x })));
    if (i < n) r.push({ it: canciones[i], num: i + 1 });
  }
  return r;
}

/** Sube (-1) o baja (+1) un momento. Las canciones no cambian de orden entre ellas. */
export function mover(l, id, dir, canciones = l.items || []) {
  const r = orden(l, canciones), i = r.findIndex((x) => x.m?.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= r.length) return momentos(l);
  const otro = r[j].m;
  [r[i], r[j]] = [r[j], r[i]];
  const n = canciones.length;
  let antes = 0;
  const lista = [];
  for (const x of r) {
    if (x.it) { antes++; continue; }
    // Sin canciones todavía no se sabe dónde quedarán: cada uno toma el lugar del otro.
    const tras = !n ? (x.m.id === id ? otro.tras : x.m.id === otro?.id ? r.find((y) => y.m?.id === id).m.tras : x.m.tras) : antes === n ? FINAL : antes;
    lista.push({ ...x.m, tras });
  }
  return lista;
}

export const quien = (m, persona) => (m.pid && persona(m.pid)) || m.nombre || '';
export const mios = (l, yo) => (yo ? momentos(l).filter((m) => m.pid === yo) : []);

/** La última fecha anterior a `hasta` en que cada persona hizo ese momento, para repartir: Map(pid → fecha). */
export function ultimaVez(setlists, que, hasta) {
  const r = new Map();
  for (const l of setlists) if (l.date < hasta) for (const m of momentos(l)) if (m.que === que && m.pid && !(r.get(m.pid) >= l.date)) r.set(m.pid, l.date);
  return r;
}

/** Quienes tienen algo asignado pero avisaron que no van, o marcaron que no pueden ese día. */
export function noVan(l, persona) {
  return [...new Set(momentos(l).map((m) => m.pid).filter(Boolean))].filter((pid) => {
    const t = (l.team || []).find((y) => y.pid === pid);
    return t?.status === 'no' || (t?.status !== 'yes' && persona(pid)?.disp?.[l.date] === 'no');
  });
}

/** El último programa de un servicio anterior, para copiarlo. */
export const anterior = (setlists, l) => setlists.filter((x) => x.id !== l.id && momentos(x).length && x.date <= (l.date || '9999')).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
/** Se copia el orden; quién hace cada cosa cambia cada domingo. */
export const copiarDe = (otro) => momentos(otro).map((m) => ({ ...m, id: uid(), pid: '', nombre: '', detalle: '' }));

export function texto(l, persona, titulo) {
  return [`*${l.name || 'Servicio'}* · programa`, '', ...orden(l).map((x, i) => `${i + 1}. ${x.it ? `♪ ${titulo(x.it)}` : [x.m.que, quien(x.m, persona), x.m.detalle].filter(Boolean).join(' · ')}`)].join('\n');
}
