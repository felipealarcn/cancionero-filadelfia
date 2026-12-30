import { puestos } from './roles.js';
// Historial de uso de canciones y búsqueda dentro de la letra. Funciones puras: no tocan el DOM ni el almacenamiento.
import { parseChord } from './chords.js';
import { lyricsOnly } from './chordpro.js';
import { norm } from './ui.js';
import { localISO } from './dates.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DIA = 86400000;

/** ¿La canción tiene al menos un acorde real? Una sección con solo [N.C.] no cuenta. */
export function tieneAcordes(song) {
  return (song?.sections || []).some((s) => {
    for (const m of String(s.text || '').matchAll(/\[([^\]]*)\]/g)) {
      if (parseChord(m[1], true)) return true;
    }
    return false;
  });
}

/** songId -> { veces, ultima }. Solo servicios con fecha <= hoyISO; una canción cuenta una vez por servicio. */
export function usoDeCanciones(setlists = [], hoyISO = localISO()) {
  const uso = new Map();
  for (const l of setlists || []) {
    const fecha = l?.date;
    if (!ISO.test(fecha || '') || fecha > hoyISO) continue;
    const ids = new Set((l.items || []).map((it) => it.songId).filter(Boolean));
    for (const id of ids) {
      const u = uso.get(id) || { veces: 0, ultima: '' };
      u.veces++;
      if (fecha > u.ultima) u.ultima = fecha;
      uso.set(id, u);
    }
  }
  return uso;
}

const aUTC = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };

/** "hoy", "ayer", "hace 5 días", "hace 3 semanas", "hace 1 mes", "hace 2 años"… '' si no hay fecha válida. */
export function haceCuanto(ultimaISO, hoyISO = localISO()) {
  if (!ISO.test(ultimaISO || '') || !ISO.test(hoyISO || '')) return '';
  const d = Math.round((aUTC(hoyISO) - aUTC(ultimaISO)) / DIA);
  if (d < 0) return '';
  if (d === 0) return 'hoy';
  if (d === 1) return 'ayer';
  if (d < 7) return `hace ${d} días`;
  if (d < 30) {
    const s = Math.floor(d / 7);
    return s === 1 ? 'hace 1 semana' : `hace ${s} semanas`;
  }
  if (d < 365) {
    const m = Math.floor(d / 30);
    return m === 1 ? 'hace 1 mes' : `hace ${m} meses`;
  }
  const a = Math.floor(d / 365);
  return a === 1 ? 'hace 1 año' : `hace ${a} años`;
}

// Deja solo letras y dígitos en minúsculas sin tildes, con un espacio entre palabras.
const clave = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();

/** Primera línea de la letra (sin acordes) donde aparece q; '' si no aparece. q debe venir normalizada con norm. */
export function buscarEnLetra(song, q) {
  const buscado = clave(q);
  if (buscado.length < 3) return '';
  for (const sec of song?.sections || []) {
    for (const linea of lyricsOnly(sec.text || '').split('\n')) {
      if (!linea.trim()) continue;
      if (clave(linea).includes(buscado)) return linea.replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}

/** El servicio más cercano, de hoy en adelante, en que está convocada una persona: { l, status } o null. */
export function proximoDe(servicios, pid, hoy) {
  const l = servicios.filter((x) => x.date >= hoy && (x.team || []).some((t) => t.pid === pid)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0];
  return l ? { l, status: l.team.find((t) => t.pid === pid).status || 'pending' } : null;
}

/** El próximo servicio en que va la canción y ya tiene tono: ese es el tono del equipo. */
export function tonoDelProximo(servicios, songId, hoy = localISO()) {
  const orden = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || '');
  for (const l of servicios.filter((x) => x.date >= hoy).sort(orden)) {
    const item = l.items.find((i) => i.songId === songId && i.key);
    if (item) return { l, item };
  }
  return null;
}

/** Quien solo avisó que no podía, sin haber sido convocado, no es parte del equipo que se repite. */
export const convocado = (t) => !(t.status === 'no' && !t.role);
/** El servicio con equipo más reciente antes de este, para repetir a los mismos. */
export const equipoAnterior = (servicios, l) => servicios.filter((x) => x.id !== l.id && x.team?.some(convocado) && x.date && (!l.date || x.date <= l.date)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] || null;

/** Los turnos de una persona: los que vienen (el más cercano primero) y los que ya sirvió (el último primero). */
export function turnosDe(servicios, pid, hoy = localISO()) {
  const con = servicios.map((l) => ({ l, t: (l.team || []).find((x) => x.pid === pid) })).filter((x) => x.t && ISO.test(x.l.date || ''));
  const orden = (a, b) => a.l.date.localeCompare(b.l.date) || (a.l.time || '').localeCompare(b.l.time || '');
  return { vienen: con.filter((x) => x.l.date >= hoy).sort(orden), hechos: con.filter((x) => x.l.date < hoy && x.t.status !== 'no').sort((a, b) => orden(b, a)) };
}
/** [['Guitarra', 5], ['Coros', 2]]: en qué ha servido, de lo más a lo menos. */
export function porRol(hechos) {
  const n = new Map(); hechos.forEach(({ t }) => puestos(t.role).forEach((r) => n.set(r, (n.get(r) || 0) + 1)));
  return [...n].sort((a, b) => b[1] - a[1]);
}

/** Las veces que se ha cantado una canción, la más reciente primero: { l, it, key, lead } (key '' si nadie la definió). */
export function vecesCantada(servicios, songId, hoy = localISO()) {
  return servicios.filter((l) => ISO.test(l.date || '') && l.date <= hoy).sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''))
    .flatMap((l) => (l.items || []).filter((it) => it.songId === songId).slice(0, 1).map((it) => ({ l, it, key: it.key || '', lead: it.lead || '' })));
}
/** En qué tono la cantó cada persona la última vez: [{ pid, key, fecha }], lo más reciente primero. */
export function tonosPorVoz(servicios, songId, hoy = localISO()) {
  const ya = new Map();
  for (const v of vecesCantada(servicios, songId, hoy)) if (v.lead && v.key && !ya.has(v.lead)) ya.set(v.lead, { pid: v.lead, key: v.key, fecha: v.l.date });
  return [...ya.values()];
}
/** Roles que suele haber (en al menos la mitad de los últimos servicios con equipo) y que en este no están. */
export function rolesQueFaltan(servicios, l, cuantosMirar = 6) {
  const antes = servicios.filter((x) => x.id !== l.id && x.team?.some((t) => t.role) && x.date && x.date <= (l.date || '9999')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, cuantosMirar);
  if (antes.length < 2) return [];
  const n = new Map();
  for (const x of antes) for (const r of new Set(x.team.filter((t) => t.status !== 'no').flatMap((t) => puestos(t.role)))) n.set(r, (n.get(r) || 0) + 1);
  const hay = new Set((l.team || []).filter((t) => t.status !== 'no').flatMap((t) => puestos(t.role)));
  return [...n].filter(([r, c]) => c * 2 >= antes.length && !hay.has(r)).sort((a, b) => b[1] - a[1]).map(([r]) => r);
}
/** Los puestos sin cubrir de un culto: [{ rol, no: [pid] }]. Primero los de quienes avisaron que no pueden; después, los que suele haber. */
export function puestosLibres(servicios, l) {
  const van = new Set((l.team || []).filter((t) => t.status !== 'no').flatMap((t) => puestos(t.role))), r = new Map();
  for (const t of l.team || []) if (t.status === 'no') for (const x of puestos(t.role)) if (!van.has(x)) r.set(x, [...(r.get(x) || []), t.pid]);
  for (const rol of (l.team || []).some(convocado) ? rolesQueFaltan(servicios, l) : []) if (!r.has(rol)) r.set(rol, []);
  return [...r].map(([rol, no]) => ({ rol, no }));
}
/** Resumen de los últimos días: cultos, quién ha servido y qué se ha cantado. */
export function resumen(servicios, personas, canciones, dias = 90, hoy = localISO()) {
  const desde = new Date(aUTC(hoy) - dias * DIA).toISOString().slice(0, 10);
  const cultos = servicios.filter((l) => ISO.test(l.date || '') && l.date < hoy && l.date >= desde && (l.items?.length || l.team?.length));
  const gente = personas.map((p) => ({ p, veces: cultos.filter((l) => l.team?.some((t) => t.pid === p.id && t.status !== 'no')).length })).sort((a, b) => b.veces - a.veces || a.p.name.localeCompare(b.p.name, 'es'));
  const uso = usoDeCanciones(cultos, hoy), todas = usoDeCanciones(servicios, hoy);
  const mas = canciones.map((s) => ({ s, veces: uso.get(s.id)?.veces || 0 })).filter((x) => x.veces).sort((a, b) => b.veces - a.veces || a.s.title.localeCompare(b.s.title, 'es'));
  const dormidas = canciones.filter((s) => todas.has(s.id) && !uso.has(s.id)).map((s) => ({ s, ultima: todas.get(s.id).ultima })).sort((a, b) => a.ultima.localeCompare(b.ultima));
  const nunca = canciones.filter((s) => !todas.has(s.id));
  return { cultos: cultos.length, gente, mas, dormidas, nunca };
}

/** Las canciones que ha cantado una persona, con el tono de la última vez: [{ songId, key, veces, ultima }]. */
export function loQueCanta(servicios, pid, hoy = localISO()) {
  const m = new Map();
  for (const l of servicios.filter((x) => ISO.test(x.date || '') && x.date <= hoy).sort((a, b) => b.date.localeCompare(a.date))) {
    for (const it of l.items || []) {
      if (it.lead !== pid) continue;
      const x = m.get(it.songId) || { songId: it.songId, key: it.key || '', veces: 0, ultima: l.date };
      x.veces++; x.key ||= it.key || ''; m.set(it.songId, x);
    }
  }
  return [...m.values()].sort((a, b) => b.veces - a.veces || b.ultima.localeCompare(a.ultima));
}
