// Videos de YouTube para ensayar, por parte. Solo se guarda el identificador del video: no se necesita cuenta ni clave.
import { uid } from './chordpro.js';
import { conLimite } from './nube.js';

// suple: qué mostrar si no hay video propio de esa parte (antes de caer en el general).
export const PARTES = [
  { id: 'general', nombre: 'General', busca: '' },
  { id: 'voces', nombre: 'Voces', busca: 'voces tutorial' },
  { id: 'soprano', nombre: 'Soprano', busca: 'voz soprano', suple: 'voces' },
  { id: 'contralto', nombre: 'Contralto', busca: 'voz contralto', suple: 'voces' },
  { id: 'tenor', nombre: 'Tenor', busca: 'voz tenor', suple: 'voces' },
  { id: 'vozgrave', nombre: 'Voz grave', busca: 'voz bajo barítono', suple: 'voces' },
  { id: 'guitarra', nombre: 'Guitarra', busca: 'guitarra tutorial' },
  { id: 'bajo', nombre: 'Bajo eléctrico', busca: 'bajo eléctrico tutorial' },
  { id: 'bateria', nombre: 'Batería', busca: 'batería tutorial' },
  { id: 'percusion', nombre: 'Percusión', busca: 'percusión tutorial', suple: 'bateria' },
  { id: 'teclado', nombre: 'Teclado', busca: 'piano teclado tutorial' },
  { id: 'violin', nombre: 'Violín', busca: 'violín tutorial' },
  { id: 'flauta', nombre: 'Flauta', busca: 'flauta tutorial' },
];
export const parte = (id) => PARTES.find((p) => p.id === id) || PARTES[0];

const VID = /^[\w-]{11}$/;

/** El identificador de un enlace de YouTube (watch, youtu.be, shorts, live, embed), o ''. */
export function idYouTube(texto) {
  const t = String(texto || '').trim();
  const m = /https?:\/\/\S+/i.exec(t);
  let u; try { u = new URL(m ? m[0] : `https://${t}`); } catch { return ''; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let v = '';
  if (host === 'youtu.be') v = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, a, b] = u.pathname.split('/');
    v = a === 'watch' ? u.searchParams.get('v') : ['shorts', 'live', 'embed', 'v'].includes(a) ? b : '';
  }
  return VID.test(v || '') ? v : '';
}

const valido = (v) => !!v && typeof v.id === 'string' && VID.test(v.vid || '');

/** Videos vigentes de la canción; el enlace de referencia antiguo cuenta como general. */
export function videosDe(song, parteId) {
  const all = (song?.videos || []).filter((v) => valido(v) && !v.off);
  const viejo = idYouTube(song?.link);
  if (viejo && !(song.videos || []).some((v) => v.vid === viejo && v.parte === 'general')) all.push({ id: 'link', parte: 'general', vid: viejo, titulo: '', key: '', at: 0 });
  return parteId ? all.filter((v) => v.parte === parteId) : all;
}

/** El video que le toca a una parte: {video, de} donde de = parte de la que salió, o null si no hay ninguno. */
export function videoPara(song, parteId) {
  for (const p of [parteId, parte(parteId).suple, 'general']) {
    const v = p && videosDe(song, p)[0];
    if (v) return { video: v, de: p };
  }
  return null;
}

export function agregarVideo(song, { parte: p, vid, titulo = '', key = '' }) {
  const v = { id: uid(), parte: p, vid, titulo, key, at: Date.now() };
  song.videos = [...(song.videos || []), v];
  return v;
}
/** Se marca como quitado en vez de borrarlo, para que otro teléfono no lo reviva al juntar. */
export function quitarVideo(song, id) {
  if (id === 'link') { song.link = ''; return; }
  song.videos = (song.videos || []).map((v) => (v.id === id ? { id: v.id, vid: v.vid, parte: v.parte, off: true, at: Math.max(Date.now(), (v.at || 0) + 1) } : v));
}

/** Junta los videos de dos copias de la canción: nadie pierde el que agregó. Gana lo último de cada video. */
export function juntarVideos(a = [], b = []) {
  const m = new Map();
  for (const v of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!valido(v)) continue;
    const y = m.get(v.id);
    if (!y || (v.at || 0) > (y.at || 0)) m.set(v.id, v);
  }
  return [...m.values()].sort((x, y) => (x.at || 0) - (y.at || 0) || x.id.localeCompare(y.id));
}

/** Abre YouTube con una lista armada al vuelo (YouTube acepta hasta 50). */
export const urlLista = (vids) => (vids.length === 1 ? `https://www.youtube.com/watch?v=${vids[0]}` : `https://www.youtube.com/watch_videos?video_ids=${vids.slice(0, 50).join(',')}`);
export const urlBuscar = (song, parteId) => `https://www.youtube.com/results?search_query=${encodeURIComponent([song.title, song.artist, parte(parteId).busca].filter(Boolean).join(' '))}`;

/** Título del video, para no tener que escribirlo. '' si no se puede. */
export async function tituloDe(vid) {
  try {
    const pedido = fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`).then((r) => (r.ok ? r.json() : {}));
    return String((await conLimite(pedido, 6000)).title || '').slice(0, 120); // «Guardar» espera este título: nunca más de 6 s
  } catch { return ''; }
}
