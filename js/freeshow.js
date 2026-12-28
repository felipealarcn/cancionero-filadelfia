// «Del culto a las pantallas»: un proyecto de FreeShow con las canciones del servicio en orden.
// Reglas de la iglesia: 2 líneas por diapositiva, letra grande y centrada, título en 2 líneas y asterisco al final de cada canción.
import { lyricsOnly } from './chordpro.js';

export const LARGO = 23; // más que esto se parte en dos líneas
/** 170 px, y un poco menos solo si la línea es tan larga que no cabría a lo ancho (así no salta una palabra sola). */
export const letraPx = (lineas) => Math.min(170, Math.floor((170 * 20) / Math.max(...lineas.map((x) => x.length))));

/** Parte una línea larga en trozos parejos, de preferencia después de una coma. */
export function partirLinea(linea, max = LARGO) {
  const t = linea.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return [t];
  const p = t.split(' '); if (p.length < 2) return [t];
  let mejor = 1, costo = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' '), b = p.slice(i).join(' ');
    const c = Math.max(a.length, b.length) - (/[,;:.]$/.test(a) ? 4 : 0);
    if (c < costo) { costo = c; mejor = i; }
  }
  return [...partirLinea(p.slice(0, mejor).join(' '), max), ...partirLinea(p.slice(mejor).join(' '), max)];
}

/** Las diapositivas de una canción, en el orden en que se canta: [{grupo, lineas}]. */
export function diapositivas(song, arr) {
  const orden = arr?.order?.length ? arr.order : song.sections.map((s) => ({ s: s.id }));
  const r = [];
  for (const o of orden) {
    const sec = song.sections.find((x) => x.id === o.s); if (!sec) continue;
    // Barras de compás, guiones o «x2» sueltos (intros, interludios) no van a las pantallas.
    const lineas = lyricsOnly(sec.text).split('\n').map((x) => x.replace(/\|/g, ' ').trim()).filter((x) => /\p{L}/u.test(x.replace(/\(?\s*(x\s*\d+|\d+\s*x)\s*\)?/gi, ''))).flatMap((x) => partirLinea(x));
    for (let i = 0; i < lineas.length; i += 2) r.push({ grupo: sec.name || '', lineas: lineas.slice(i, i + 2) });
  }
  if (r.length) { const u = r[r.length - 1]; r[r.length - 1] = { ...u, lineas: [...u.lineas.slice(0, -1), `${u.lineas[u.lineas.length - 1]} *`] }; }
  return r;
}

const estilo = (px, extra = '') => `font-family: 'Inter Tight';font-size: ${px}px;font-weight: 700;color: #FFFFFF;text-shadow: none;-webkit-text-stroke-width: 0px;${extra}`;
const caja = (filas, px, extra = '') => ({
  style: `top: 145px;left: 40px;width: 1840px;height: 720px;font-size: ${px}px;line-height: 1.36;text-wrap: balance;`,
  align: 'align-items: center;', textFit: 'none',
  lines: filas.map((value) => ({ align: 'text-align: center;', text: [{ value, style: estilo(px, extra) }] })),
});
const diapo = (grupo, items) => ({ group: grupo, color: null, settings: {}, notes: '', items });

/** canciones: [{song, arr}], y entre ellas {momento, detalle} del programa del culto. Devuelve el contenido de data.json del proyecto. */
export function proyecto(nombre, canciones, ahora = Date.now(), base = `alabanza-${ahora.toString(36)}`) {
  const shows = {}, lista = [];
  canciones.forEach(({ song: cancion, arr, momento, detalle }, i) => {
    const sid = `${base}-${i}`, slides = {}, orden = [];
    // Un momento del culto es una sola diapositiva con su nombre; sin asterisco, que es el fin de una canción.
    const song = cancion || { title: momento, sections: [] };
    const sumar = (d) => { const k = `${sid}-${orden.length}`; slides[k] = d; orden.push({ id: k }); };
    const titulo = (song.title || 'Sin título').toUpperCase();
    sumar(diapo('Título', [caja(partirLinea(titulo, Math.max(12, Math.ceil(titulo.length / 2) + 2)), 130, 'letter-spacing: 3px;')]));
    if (!cancion && detalle) slides[`${sid}-0`].items.push({ ...caja(partirLinea(detalle), 70), style: 'top: 760px;left: 40px;width: 1840px;height: 260px;font-size: 70px;line-height: 1.3;text-wrap: balance;' });
    for (const d of diapositivas(song, arr)) sumar(diapo(d.grupo, [caja(d.lineas, letraPx(d.lineas))]));
    shows[sid] = {
      name: song.title || 'Sin título', category: 'presentation', settings: { activeLayout: 'default' },
      timestamps: { created: ahora, modified: ahora, used: null }, quickAccess: {}, meta: { title: song.title || '', artist: song.artist || '' },
      layouts: { default: { name: 'Estándar', notes: '', slides: orden } }, media: {}, slides,
    };
    lista.push({ id: sid, index: i });
  });
  return { project: { id: base, name: nombre, created: ahora, parent: 'default', shows: lista }, parentFolder: '', shows, overlays: {}, files: [] };
}

// ---------- zip sin comprimir (lo mínimo para que FreeShow lo abra) ----------
const TABLA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zip(nombre, texto) {
  const n = new TextEncoder().encode(nombre), d = new TextEncoder().encode(texto), crc = crc32(d);
  const armar = (partes) => { const t = partes.reduce((s, p) => s + p.length, 0), r = new Uint8Array(t); let i = 0; for (const p of partes) { r.set(p, i); i += p.length; } return r; };
  const num = (v, bytes) => Uint8Array.from({ length: bytes }, (_, i) => (v >>> (8 * i)) & 255);
  const comun = [num(20, 2), num(0x800, 2), num(0, 2), num(0, 2), num(0x21, 2), num(crc, 4), num(d.length, 4), num(d.length, 4), num(n.length, 2), num(0, 2)];
  const local = armar([num(0x04034b50, 4), ...comun, n, d]);
  const central = armar([num(0x02014b50, 4), num(20, 2), ...comun, num(0, 2), num(0, 2), num(0, 2), num(0, 4), num(0, 4), n]);
  const fin = armar([num(0x06054b50, 4), num(0, 2), num(0, 2), num(1, 2), num(1, 2), num(central.length, 4), num(local.length, 4), num(0, 2)]);
  return armar([local, central, fin]);
}
export const archivo = (nombre, canciones) => zip('data.json', JSON.stringify(proyecto(nombre, canciones)));
