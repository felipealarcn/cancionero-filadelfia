// Guías de voz: un audio corto por canción y por parte (soprano, contralto…) para ensayar.
import { uid } from './chordpro.js';
import { NUBE } from './nube.js';
import { parte } from './videos.js';

export const MAX_AUDIO = 8 * 1024 * 1024;
const RUTA = /^[A-Za-z0-9_-]+\.(m4a|mp3|webm|ogg|wav)$/;
const TIPOS = { 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'm4a', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav' };
const PARA_SUBIR = { m4a: 'audio/mp4', mp3: 'audio/mpeg', webm: 'audio/webm', ogg: 'audio/ogg', wav: 'audio/wav' };

/** {ext, tipo} de un archivo o grabación, o null si no es un audio que la base acepte. */
export function formato(type, nombre = '') {
  const ext = TIPOS[String(type || '').split(';')[0].trim().toLowerCase()] || (/\.(m4a|mp3|webm|ogg|wav)$/i.exec(nombre)?.[1] || '').toLowerCase();
  return ext ? { ext, tipo: PARA_SUBIR[ext] } : null;
}

const valido = (a) => !!a && typeof a.id === 'string' && RUTA.test(a.path || '');
export const urlAudio = (path) => `${NUBE.url}/storage/v1/object/public/audios/${path}`;
export const audiosDe = (song, parteId) => (song?.audios || []).filter((a) => valido(a) && !a.off && (!parteId || a.parte === parteId));
/** El que le toca a una parte: el suyo, o el de «Voces», o el general. */
export function audiosPara(song, parteId) {
  for (const p of [parteId, parte(parteId).suple, 'general']) { const r = p ? audiosDe(song, p) : []; if (r.length) return r; }
  return [];
}
export function agregarAudio(song, { parte: p, path, titulo = '', por = '' }) {
  const a = { id: uid(), parte: p, path, titulo, por, at: Date.now() };
  song.audios = [...(song.audios || []), a];
  return a;
}
export function quitarAudio(song, id) {
  song.audios = (song.audios || []).map((a) => (a.id === id ? { id: a.id, path: a.path, parte: a.parte, off: true, at: Math.max(Date.now(), (a.at || 0) + 1) } : a));
}
export function juntarAudios(a = [], b = []) {
  const m = new Map();
  for (const x of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!valido(x)) continue;
    const y = m.get(x.id);
    if (!y || (x.at || 0) > (y.at || 0)) m.set(x.id, x);
  }
  return [...m.values()].sort((x, y) => (x.at || 0) - (y.at || 0) || x.id.localeCompare(y.id));
}
