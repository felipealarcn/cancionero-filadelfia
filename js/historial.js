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

/** El servicio con equipo más reciente antes de este, para repetir a los mismos. */
export const equipoAnterior = (servicios, l) => servicios.filter((x) => x.id !== l.id && x.team?.length && x.date && (!l.date || x.date <= l.date)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0] || null;

/** Los turnos de una persona: los que vienen (el más cercano primero) y los que ya sirvió (el último primero). */
export function turnosDe(servicios, pid, hoy = localISO()) {
  const con = servicios.map((l) => ({ l, t: (l.team || []).find((x) => x.pid === pid) })).filter((x) => x.t && ISO.test(x.l.date || ''));
  const orden = (a, b) => a.l.date.localeCompare(b.l.date) || (a.l.time || '').localeCompare(b.l.time || '');
  return { vienen: con.filter((x) => x.l.date >= hoy).sort(orden), hechos: con.filter((x) => x.l.date < hoy && x.t.status !== 'no').sort((a, b) => orden(b, a)) };
}
/** [['Guitarra', 5], ['Coros', 2]]: en qué ha servido, de lo más a lo menos. */
export function porRol(hechos) {
  const n = new Map(); hechos.forEach(({ t }) => t.role && n.set(t.role, (n.get(t.role) || 0) + 1));
  return [...n].sort((a, b) => b[1] - a[1]);
}
