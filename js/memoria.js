// La memoria del equipo: quién hizo qué en cada canción y servicio. Funciones puras, sin DOM ni almacenamiento.
// Cada anotación viaja dentro de la canción o del servicio: {a: cuándo, p: quién (id de persona), k: de qué es, q: qué hizo}.

const TOPE = 30, JUNTAR = 10 * 60000;
const orden = (a, b) => a.a - b.a || String(a.k).localeCompare(String(b.k));
const valida = (e) => !!e && typeof e.a === 'number' && typeof e.q === 'string';

/** En orden, y de lo mismo de la misma persona en menos de 10 minutos queda solo lo último. */
function compactar(lista) {
  const log = lista.filter(valida).sort(orden);
  return log.filter((e, i) => !log.slice(i + 1).some((f) => f.k === e.k && f.p === e.p && f.a - e.a < JUNTAR)).slice(-TOPE);
}

/** Las anotaciones de una canción o un servicio que se pueden mostrar: lo dañado se salta. */
export const anotaciones = (x) => (Array.isArray(x?.log) ? x.log.filter(valida) : []);

export function anotar(x, { p = '', k, q, a = Date.now() }) {
  x.log = compactar([...(Array.isArray(x.log) ? x.log : []), { a, p, k, q }]);
  return x.log;
}

/** Las anotaciones de dos teléfonos: se conservan las de ambos, con la misma regla (si no, lo reemplazado reaparecería). */
export function juntarLog(uno, otro) {
  const todas = new Map();
  for (const e of [...(Array.isArray(uno) ? uno : []), ...(Array.isArray(otro) ? otro : [])]) if (valida(e)) todas.set(`${e.a}|${e.p}|${e.k}`, e);
  return compactar([...todas.values()]);
}

/** Todo lo anotado, de lo más nuevo a lo más viejo. */
export function novedades(canciones = [], servicios = [], tope = 80) {
  const todo = [];
  for (const [tipo, lista] of [['song', canciones], ['setlist', servicios]]) {
    for (const x of lista) for (const e of Array.isArray(x.log) ? x.log : []) {
      if (valida(e)) todo.push({ ...e, tipo, id: x.id, titulo: tipo === 'song' ? x.title || 'Sin título' : x.name || 'Servicio', fecha: tipo === 'song' ? '' : x.date || '' });
    }
  }
  return todo.sort((a, b) => b.a - a.a).slice(0, tope);
}

/** Lo que hicieron otros desde la última vez que miré. */
export const sinVer = (lista, desde, yo) => lista.filter((e) => e.a > desde && (!yo || e.p !== yo));

const sinAcordes = (t) => String(t || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const acordes = (t) => (String(t || '').match(/\[[^\]]*\]/g) || []).join('');

/** Foto de una canción para saber después qué se cambió. */
export const fotoCancion = (s) => ({
  letra: (s.sections || []).map((x) => `${x.name}:${sinAcordes(x.text)}`).join('|'),
  acordes: (s.sections || []).map((x) => acordes(x.text)).join(''),
  orden: (s.arrangements || []).map((a) => a.order.map((o) => `${o.s}/${o.note || ''}`).join()).join('|'),
  tono: s.key || '',
  datos: JSON.stringify([s.title, s.artist, s.bpm, s.time, s.tags, s.link, s.notes, s.dur]),
});
const DICE = { letra: 'cambió la letra', acordes: 'cambió los acordes', orden: 'cambió el orden', tono: 'cambió el tono', datos: 'cambió los datos' };
/** [['acordes', 'puso acordes'], …] según lo que cambió entre la foto y la canción de ahora. */
export function cambios(antes, song) {
  const ya = fotoCancion(song);
  return Object.keys(DICE).filter((k) => antes[k] !== ya[k]).map((k) => [k, k === 'acordes' && !antes.acordes ? 'puso los acordes' : DICE[k]]);
}

/** «recién», «hace 5 min», «hace 3 h», «ayer», «12 dic». */
export function cuando(a, ahora = Date.now()) {
  const min = Math.floor((ahora - a) / 60000);
  if (min < 2) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const dia = (t) => new Date(t).toDateString();
  if (dia(a) === dia(ahora)) return `hace ${Math.floor(min / 60)} h`;
  if (dia(a) === dia(ahora - 86400000)) return 'ayer';
  return new Date(a).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Lo que otro hizo sobre mí, dicho en segunda persona: «te convocó», «marcó que vas». */
export function paraMi(q, nombre) {
  if (!nombre) return q;
  const n = nombre, corto = nombre.split(' ')[0];
  if (q.startsWith(`convocó a ${n}`)) return `te convocó${q.slice(`convocó a ${n}`.length)}`;
  if (q.startsWith(`quitó a ${n}`)) return `te quitó del equipo${q.slice(`quitó a ${n}`.length)}`;
  if (q.startsWith(`marcó que ${n} va`)) return `marcó que vas${q.slice(`marcó que ${n} va`.length)}`;
  if (q === `marcó que ${n} no puede`) return 'marcó que no puedes';
  if (q.startsWith(`puso a ${n} en `)) return `te puso en ${q.slice(`puso a ${n} en `.length)}`;
  if (q.startsWith(`puso a ${corto} a cantar`)) return `te puso a cantar${q.slice(`puso a ${corto} a cantar`.length)}`;
  return q;
}
