// Cómo estaba antes la letra: las últimas versiones de cada canción, guardadas en este teléfono.
// Sirve cuando alguien (uno mismo u otro) desarma la letra o los acordes. Funciones puras.

const TOPE = 3, TANDA = 10 * 60000; // cambios seguidos son una sola edición: vale cómo estaba antes de empezar
export const letraDe = (x) => JSON.stringify((x?.sections || []).map((s) => [s.name, s.text]));
const tieneLetra = (x) => (x?.sections || []).some((s) => String(s.text || '').trim());

/** La lista con esta versión adelante; la misma si no hay nada que guardar, ya estaba o la última es de recién. */
export function conVersion(lista = [], song, a = Date.now(), { siempre = false } = {}) {
  if (!tieneLetra(song) || (lista[0] && (letraDe(lista[0]) === letraDe(song) || (!siempre && a - lista[0].a < TANDA)))) return lista;
  const copia = JSON.parse(JSON.stringify({ a, sections: song.sections, orders: Object.fromEntries((song.arrangements || []).map((r) => [r.id, r.order])) }));
  return [copia, ...lista].slice(0, TOPE);
}

/** Las versiones de dos listas, la más nueva primero y sin letras repetidas: así las ve todo el equipo. */
export function juntarVersiones(a = [], b = []) {
  const vistas = new Set();
  return [...a, ...b].sort((x, y) => y.a - x.a).filter((v) => { const k = letraDe(v); if (vistas.has(k)) return false; vistas.add(k); return true; }).slice(0, TOPE);
}

/**
 * Deja la canción con la letra de entonces. Las partes entran como nuevas y las de ahora quedan
 * marcadas como quitadas: así al juntar con otros teléfonos gana lo recuperado y no reaparece lo otro.
 */
export function recuperar(song, version, { nuevoId, marcar, a = Date.now() }) {
  for (const s of song.sections) (song.partesQuitadas ||= {})[s.id] = a;
  const ids = new Map();
  song.sections = version.sections.map((s) => { const c = { ...s, id: nuevoId() }; ids.set(s.id, c.id); marcar(c); return c; });
  const otro = Object.values(version.orders)[0] || [];
  song.arrangements.forEach((r) => { r.order = (version.orders[r.id] || otro).filter((o) => ids.has(o.s)).map((o) => ({ ...o, s: ids.get(o.s) })); });
  return song;
}
