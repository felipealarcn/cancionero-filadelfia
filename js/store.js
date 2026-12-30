// Datos del cancionero. El almacenamiento es un adaptador: {load(): db|null|Promise, save(db)}.
// Hoy: localStorage. Mañana: Supabase u otro, sin tocar las vistas.
import { fotoValida } from './foto.js';
import { juntarAudios } from './audios.js';
import { uid } from './chordpro.js';
import { localISO } from './dates.js';
import { keyInfo } from './chords.js';
import { juntarVideos } from './videos.js';
import { anotar, juntarLog } from './memoria.js';
import { conVersion, recuperar, letraDe, juntarVersiones } from './versiones.js';

export const DB_VERSION = 1;

export class LocalStorageAdapter {
  constructor(key = 'cancionero.v1') { this.key = key; }
  load() {
    const texto = localStorage.getItem(this.key);
    try { return JSON.parse(texto); } catch { this.apartar(texto); return null; }
  }
  /** Lo que no se pudo leer se guarda aparte antes de partir de nuevo, por si se puede rescatar. */
  apartar(texto = localStorage.getItem(this.key)) { try { if (texto) localStorage.setItem(`${this.key}.danado`, texto); } catch {} }
  save(db) { localStorage.setItem(this.key, JSON.stringify(db)); }
}

export class MemoryAdapter {
  constructor(db = null) { this.db = db; }
  load() { return this.db; }
  save(db) { this.db = JSON.parse(JSON.stringify(db)); }
}

export const DEFAULT_SETTINGS = {
  theme: 'auto', notation: 'abc', fontSize: 20, showChords: true, nashville: false,
  repeats: 'label', columnas: 'auto', scrollSpeed: 28, showNotes: true,
};

// deleted: borrados por avisar a la base · sync: hasta dónde se bajó y qué versión de cada cosa ya está arriba.
const empty = () => ({ v: DB_VERSION, songs: [], setlists: [], scores: [], people: [], settings: { ...DEFAULT_SETTINGS }, deleted: {}, sync: { cursor: 0, sent: {}, v: 3 } });

// Siempre mayor que la versión anterior, aunque el reloj de otro teléfono vaya adelantado.
const stamp = (prev) => Math.max(Date.now(), (prev || 0) + 1);
const LISTS = { song: 'songs', setlist: 'setlists', score: 'scores', person: 'people' };
// Los músicos anotados antes de la versión 4 no tienen hora: siguen solo en ese teléfono hasta que alguien los comparta.
const isLocalOnly = (tipo, x) => (tipo === 'song' && (x.tags || []).includes('ejemplo')) || (tipo === 'person' && !x.updatedAt);
/** Turnos que se comparten: los que tienen hora. Los de músicos sin compartir quedan en este teléfono. */
const turnosCompartidos = (l) => (l.team || []).filter((t) => t.at);
/** Lo que sale de este teléfono. De una persona, solo su nombre y sus roles: nunca un número. */
export function publica(tipo, x) {
  const d = structuredClone(x);
  if (tipo === 'setlist') { d.team = turnosCompartidos(d); if (!d.team.length) delete d.team; }
  if (tipo === 'song' && d.antes && JSON.stringify(d).length > 90000) delete d.antes; // la base rechaza canciones enormes
  if (tipo === 'person') return { id: d.id, name: d.name, roles: d.roles || [], ...(typeof d.foto === 'string' && (d.foto === '' || fotoValida(d.foto)) ? { foto: d.foto } : {}), ...(d.disp && typeof d.disp === 'object' ? { disp: d.disp } : {}), updatedAt: d.updatedAt };
  return d;
}
/** Canción recién creada en la que nadie alcanzó a escribir nada. */
export const enBlanco = (s) => ![s.title, s.artist, s.link, s.notes, ...(s.sections || []).map((x) => x.text)].some((t) => (t || '').trim()) && !s.videos?.length;
/**
 * Cada canción de un servicio necesita su id: de él cuelgan la cejilla, el tono y el modo en vivo.
 * A las que llegan sin él se les calcula uno a partir de la canción, para que todos los teléfonos lleguen al mismo.
 */
export function ponerIds(items) {
  const usados = new Set(items.map((x) => x.id).filter(Boolean));
  for (const x of items) {
    if (x.id) continue;
    let id = `c-${x.songId}`; for (let n = 2; usados.has(id); n++) id = `c-${x.songId}-${n}`;
    usados.add(id); x.id = id;
  }
  return items;
}
const VALID = {
  // Un dato dañado en la base no puede dejar en blanco la app de todos: se ignora.
  song: (d) => typeof d.title === 'string' && Array.isArray(d.sections) && d.sections.every((x) => x?.id && typeof x.name === 'string' && typeof x.text === 'string')
    && Array.isArray(d.arrangements) && d.arrangements.length > 0 && d.arrangements.every((a) => a?.id && Array.isArray(a.order) && a.order.every(Boolean)) && (d.tags == null || Array.isArray(d.tags)),
  setlist: (d) => Array.isArray(d.items) && d.items.every((x) => x && typeof x === 'object') && (d.date == null || typeof d.date === 'string')
    && (d.team == null || (Array.isArray(d.team) && d.team.every((t) => t && typeof t.pid === 'string'))),
  person: (d) => typeof d.name === 'string' && !!d.name.trim() && d.name.length <= 80 && Array.isArray(d.roles) && d.roles.every((x) => typeof x === 'string') && (d.foto === undefined || d.foto === '' || fotoValida(d.foto)),
  // la ruta del archivo nunca puede salirse de su carpeta
  score: (d) => typeof d.title === 'string' && /^[\w-]+\.(pdf|jpg|png)$/.test(d.path),
};
const isValid = (tipo, d) => !!d && VALID[tipo](d);

/** Pone los datos de src en dst sin cambiar los objetos (ni los de adentro, por id): lo que está en pantalla sigue siendo válido. */
export function fundir(dst, src) {
  for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k];
  for (const [k, v] of Object.entries(src)) {
    if (Array.isArray(v) && Array.isArray(dst[k])) {
      const antes = new Map(dst[k].filter((x) => x?.id).map((x) => [x.id, x]));
      dst[k] = v.map((x) => (x?.id && antes.has(x.id) ? fundir(antes.get(x.id), x) : x));
    } else dst[k] = v;
  }
  return dst;
}

const DATOS = { song: ['title', 'artist', 'bpm', 'time', 'tags', 'link', 'notes', 'dur'], setlist: ['name', 'date', 'time', 'place', 'notes'] };
/** Marca que se cambió un dato suelto (nombre, hora, tempo…): cada uno se junta por separado (ver juntarDatos). */
export const marcarDato = (x, campo) => { x.datosAt = { ...x.datosAt, [campo]: stamp(x.datosAt?.[campo]) }; };
function juntarDatos(tipo, gana, otra) {
  const r = { ...gana }, at = { ...gana.datosAt };
  for (const k of DATOS[tipo]) if ((otra.datosAt?.[k] || 0) > (at[k] || 0)) { at[k] = otra.datosAt[k]; if (k in otra) r[k] = otra[k]; else delete r[k]; }
  if (Object.keys(at).length) r.datosAt = at;
  return r;
}
/** Marca que se escribió en una parte de la letra (ver juntarPartes). */
export const marcarParte = (sec) => { sec.at = stamp(sec.at); };
/** Quita una parte de la letra y del orden, dejando constancia para que no reaparezca al juntar. */
export function quitarSeccion(song, i) {
  const [s] = song.sections.splice(i, 1);
  (song.partesQuitadas ||= {})[s.id] = Date.now();
  song.arrangements.forEach((a) => { a.order = a.order.filter((o) => o.s !== s.id); });
}
/** Dos personas en partes distintas de la misma canción: de cada parte queda lo último que se escribió en ella. */
function juntarPartes(gana, otra) {
  const partesQuitadas = { ...otra.partesQuitadas, ...gana.partesQuitadas }, o = new Map((otra.sections || []).map((s) => [s.id, s]));
  const sections = gana.sections.filter((s) => !partesQuitadas[s.id]).map((s) => { const b = o.get(s.id); return b && (b.at || 0) > (s.at || 0) ? b : s; });
  const ya = new Set(sections.map((s) => s.id));
  const nuevas = (otra.sections || []).filter((s) => s.at && !ya.has(s.id) && !partesQuitadas[s.id]); // sin hora no se sabe si la agregaron o la quitaron
  const orden = new Map((otra.arrangements || []).map((a) => [a.id, a.order]));
  const arrangements = gana.arrangements.map((a) => {
    const suma = (orden.get(a.id) || []).filter((x) => nuevas.some((s) => s.id === x.s)), queda = a.order.filter((x) => !partesQuitadas[x.s]);
    return suma.length || queda.length < a.order.length ? { ...a, order: [...queda, ...suma] } : a;
  });
  return { sections: [...sections, ...nuevas], arrangements, ...(Object.keys(partesQuitadas).length ? { partesQuitadas } : {}) };
}

/** Turnos de dos teléfonos: de cada persona queda lo último que se marcó, y quien salió no reaparece. */
function juntarTurnos(gana, otra) {
  const teamQuitados = { ...otra.teamQuitados };
  for (const [k, v] of Object.entries(gana.teamQuitados || {})) teamQuitados[k] = Math.max(v, teamQuitados[k] || 0);
  const o = new Map((otra.team || []).map((t) => [t.pid, t])), ya = new Set((gana.team || []).map((t) => t.pid));
  const team = [...(gana.team || []).map((t) => { const b = o.get(t.pid); return b && (b.at || 0) > (t.at || 0) ? b : t; }), ...(otra.team || []).filter((t) => !ya.has(t.pid))]
    .filter((t) => !t.at || t.at > (teamQuitados[t.pid] || 0));
  return { team, ...(Object.keys(teamQuitados).length ? { teamQuitados } : {}) };
}

/**
 * Gana la versión más nueva, pero se rescata de la otra lo que dos personas suelen cambiar a la vez:
 * los videos y cada parte de la letra de una canción, y el tono de cada canción del servicio.
 */
export function combinar(tipo, gana, otra) {
  if (tipo === 'song') {
    const videos = juntarVideos(gana.videos, otra.videos), partes = juntarPartes(gana, otra);
    const log = juntarLog(gana.log, otra.log);
    const audios = juntarAudios(gana.audios, otra.audios);
    const antes = juntarVersiones(gana.antes, otra.antes);
    const tildesNo = [...new Set([...(gana.tildesNo || []), ...(otra.tildesNo || [])])];
    return { ...juntarDatos(tipo, gana, otra), ...partes, ...(videos.length ? { videos } : {}), ...(audios.length ? { audios } : {}), ...(log.length ? { log } : {}), ...(antes.length ? { antes } : {}), ...(tildesNo.length ? { tildesNo } : {}) };
  }
  if (tipo === 'setlist') {
    const o = new Map((otra.items || []).map((x) => [x.id, x]));
    const items = gana.items.map((it) => {
      const b = o.get(it.id); if (!b) return it;
      const canta = (b.leadAt || 0) > (it.leadAt || 0), tono = (b.keyAt || 0) > (it.keyAt || 0), nota = (b.noteAt || 0) > (it.noteAt || 0), cejilla = (b.capoAt || 0) > (it.capoAt || 0);
      return tono || nota || cejilla || canta ? { ...it, ...(canta && { lead: b.lead, leadAt: b.leadAt }), ...(tono && { key: b.key, keyAt: b.keyAt, arrId: b.arrId || '' }), ...(nota && { note: b.note, noteAt: b.noteAt }), ...(cejilla && { capo: b.capo, capoAt: b.capoAt }) } : it;
    });
    // Lo que el otro agregó también queda, salvo que alguien lo haya quitado a propósito.
    const quitados = { ...otra.quitados, ...gana.quitados }, ya = new Set(items.map((x) => x.id));
    const junta = items.filter((x) => !quitados[x.id]).concat((otra.items || []).filter((x) => x.id && !ya.has(x.id) && !quitados[x.id]));
    // El orden es el del último que ordenó la lista, aunque el otro haya guardado otra cosa después.
    const orden = Math.max(gana.orderAt || 0, otra.orderAt || 0);
    if ((otra.orderAt || 0) > (gana.orderAt || 0)) {
      const pos = new Map((otra.items || []).map((x, i) => [x.id, i]));
      junta.sort((a, b) => (pos.get(a.id) ?? 1e6) - (pos.get(b.id) ?? 1e6));
    }
    const log = juntarLog(gana.log, otra.log);
    const son = (otra.sonidoAt || 0) > (gana.sonidoAt || 0) ? otra : gana;
    const prog = (otra.programaAt || 0) > (gana.programaAt || 0) ? otra : gana;
    return { ...juntarDatos(tipo, gana, otra), ...juntarTurnos(gana, otra), ...(prog.programaAt ? { programa: prog.programa || [], programaAt: prog.programaAt } : {}), ...(son.sonidoAt ? { sonido: son.sonido || [], sonidoAt: son.sonidoAt } : {}), ...(log.length ? { log } : {}), items: junta, ...(orden ? { orderAt: orden } : {}), ...(Object.keys(quitados).length ? { quitados } : {}) };
  }
  return gana;
}
// La base devuelve los campos en otro orden: se compara el contenido, no el texto.
const orden = (v) => (Array.isArray(v) ? v.map(orden) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, orden(v[k])])) : v);
/** Quita una canción de un servicio dejando constancia, para que no reaparezca al juntar con otro teléfono. */
export function quitarItems(l, cuales) {
  l.items = l.items.filter((it) => { if (!cuales(it)) return true; (l.quitados ||= {})[it.id] = Date.now(); return false; });
}
const difiere = (a, b) => !igual(turnosCompartidos(a), turnosCompartidos(b)) || ['teamQuitados', 'videos', 'sections', 'arrangements', 'partesQuitadas', 'items', 'quitados', 'orderAt', 'datosAt', 'log', 'antes', 'tildesNo', 'sonido', 'programa', 'audios'].some((k) => !igual(a[k] || [], b[k] || []));
const igual = (a, b) => JSON.stringify(orden(a)) === JSON.stringify(orden(b));

export function newArrangement(song, name = 'Como la cantamos') {
  return {
    id: uid(), name, key: song.key || 'G', capo: 0, bpm: song.bpm || 0, lead: '', notes: '',
    order: song.sections.map((s) => ({ s: s.id, note: '' })),
  };
}

/** El tono «G» viene puesto de fábrica: sin acordes y sin que nadie lo haya elegido, todavía no se sabe. */
export const knowsKey = (song) => !!song.keyOk || (song.key || 'G') !== 'G' || song.arrangements.some((a) => (a.key || 'G') !== 'G') || song.sections.some((s) => /\[[A-GDRMFSL]/.test(s.text));

/** Cambia el tono original; las versiones que iban en ese tono lo siguen. */
export function setSongKey(song, key) {
  song.arrangements.forEach((a) => { if (!a.key || a.key === song.key) a.key = key; });
  song.key = key; song.keyOk = true;
}

/** Suma a una canción lo que se pegó. Si aún no tenía acordes, el tono es el de lo pegado; las versiones lo siguen. */
export function agregarPegado(song, r) {
  const teniaAcordes = song.sections.some((s) => /\[[A-GDRMFSL]/.test(s.text));
  r.sections.forEach(marcarParte);
  song.sections.push(...r.sections);
  const a = song.arrangements.find((x) => x.id === song.defaultArr) || song.arrangements[0]; a?.order.push(...r.order);
  if (!teniaAcordes && keyInfo(r.key)) setSongKey(song, r.key);
}

/** Sube o baja una parte de la letra. Si se cantaba tal como estaba escrita, el orden la sigue. */
export function moverSeccion(song, i, d) {
  const j = i + d, l = song.sections; if (j < 0 || j >= l.length) return false;
  const natural = song.arrangements.filter((a) => a.order.length === l.length && a.order.every((o, k) => o.s === l[k].id));
  [l[i], l[j]] = [l[j], l[i]];
  natural.forEach((a) => { [a.order[i], a.order[j]] = [a.order[j], a.order[i]]; });
  return true;
}
/** Copia una parte y la deja sonando justo después de la original. */
export function duplicarSeccion(song, i) {
  const s = song.sections[i], c = { id: uid(), name: `${s.name} (copia)`, text: s.text }; marcarParte(c);
  song.sections.splice(i + 1, 0, c);
  song.arrangements.forEach((a) => { const k = a.order.findIndex((o) => o.s === s.id); if (k >= 0) a.order.splice(k + 1, 0, { s: c.id, note: '' }); });
  return c;
}

export function blankSong(partial = {}) {
  const song = {
    id: uid(), title: '', artist: '', key: 'G', bpm: 72, time: '4/4', tags: [], language: 'es',
    link: '', notes: '', sections: [], arrangements: [], defaultArr: null,
    createdAt: Date.now(), updatedAt: Date.now(), ...partial,
  };
  if (!song.arrangements.length) {
    const a = newArrangement(song);
    song.arrangements.push(a);
    song.defaultArr = a.id;
  }
  return song;
}

const cuenta = (d) => ['songs', 'setlists', 'scores', 'people'].reduce((n, k) => n + (d[k]?.length || 0), 0);
const avisar = (oyentes, ...x) => [...oyentes].forEach((f) => { try { f(...x); } catch (e) { console.error(e); } });
/** Saca de lo guardado lo que dejaría una pantalla en blanco; lo demás queda igual. */
function sanear(d) {
  const lista = (x) => (Array.isArray(x) ? x : []).filter((y) => y && typeof y === 'object' && y.id);
  return { ...d, songs: lista(d.songs).map((s) => (s.title == null ? { ...s, title: '' } : s)).filter((s) => isValid('song', s)), setlists: lista(d.setlists).filter((l) => isValid('setlist', l)),
    scores: lista(d.scores), people: lista(d.people), deleted: d.deleted && typeof d.deleted === 'object' ? d.deleted : {} };
}

export class Store {
  constructor(adapter = new LocalStorageAdapter()) {
    this.adapter = adapter;
    this.db = empty();
    this.listeners = new Set();
    this.remotos = new Set();
    this._t = null;
    this.ready = Promise.resolve().then(() => adapter.load()).then((d) => {
      if (d && d.songs) { const antes = cuenta(d); d = sanear(d); if (cuenta(d) < antes) { adapter.apartar?.(); d.sync = { ...d.sync, cursor: 0 }; } } // lo que se sacó se baja de nuevo
      if (d && d.songs) this.db = { ...empty(), ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) }, sync: { ...empty().sync, ...(d.sync || {}) } };
      this.db.setlists.forEach((l) => { if (Array.isArray(l.items)) ponerIds(l.items); if (l.quitados) delete l.quitados.undefined; });
      if (this.db.settings.columns === 2) this.db.settings.columnas = 2; // quien había elegido dos columnas las conserva
      delete this.db.settings.columns;
      if (this.db.settings.cejillas) delete this.db.settings.cejillas.undefined;
      this.db.people = this.db.people.filter((p) => p?.id).map((p) => ({ ...p, name: p.name || '', roles: Array.isArray(p.roles) ? p.roles : [p.role].filter(Boolean) }));
      // Las versiones anteriores saltaban las partituras y las personas: se baja todo de nuevo una vez.
      if (d && d.songs && d.sync?.v !== 3) { this.db.sync.cursor = 0; this.db.sync.v = 3; }
      this.emit();
    }).catch((e) => { console.error('No se pudieron leer los datos', e); adapter.apartar?.(); this.db = empty(); this.emit(); }); // vuelve a bajar todo de la base
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  /** fn(claves): avisa qué llegó de la base ('song:id', 'setlist:id'…), antes de redibujar. */
  onRemote(fn) { this.remotos.add(fn); return () => this.remotos.delete(fn); }
  emit() { this.completar(); avisar(this.listeners); }
  /** En una actividad como el campamento nadie se va: todos están en todos los servicios. Lo que se cambie a mano manda. */
  completar() {
    if (!this.todos) return;
    const gente = this.db.people.filter((p) => p.updatedAt);
    for (const l of this.db.setlists) for (const p of gente) {
      const t = this.turno(l, p.id), role = p.roles?.[0] || '';
      if (!t) (l.team ||= []).push({ pid: p.id, role, status: 'yes', fijo: true });
      else if (t.fijo && !t.at) t.role = role;
    }
  }
  _persist() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.flush(), 250);
    this.emit();
  }
  flush() { clearTimeout(this._t); try { this.adapter.save(this.db); this.fallo = false; } catch (e) { console.error('No se pudo guardar', e); if (!this.fallo) { this.fallo = true; this.onFallo?.(); } } }

  /** Marca un cambio en el momento en que se escribe, aunque se guarde un poco después: así la respuesta de la nube no lo pisa. */
  tocar(x) { x.updatedAt = stamp(x.updatedAt); }

  // Canciones
  songs() { return this.db.songs; }
  song(id) { return this.db.songs.find((s) => s.id === id) || null; }
  saveSong(song) {
    song.updatedAt = stamp(song.updatedAt);
    delete this.db.deleted[`song:${song.id}`];
    const i = this.db.songs.findIndex((s) => s.id === song.id);
    if (i >= 0) this.db.songs[i] = song; else this.db.songs.push(song);
    this._persist();
    return song;
  }
  /** Una canción que nunca salió de este teléfono se descarta sin avisarle a la base. */
  descartar(id) { if (this.db.sync.sent[`song:${id}`]) { this.removeSong(id); return; } this.db.songs = this.db.songs.filter((s) => s.id !== id); this._persist(); }
  /** Si la app se cerró con una canción nueva sin escribir, se descarta al volver (salvo la que está abierta). */
  quitarEnBlanco(salvo = '') {
    const antes = this.db.songs.length;
    this.db.songs = this.db.songs.filter((s) => s.id === salvo || this.db.sync.sent[`song:${s.id}`] || !enBlanco(s));
    if (this.db.songs.length !== antes) this._persist();
  }
  removeSong(id) {
    const gone = this.song(id);
    if (!gone) return;
    this.db.deleted[`song:${id}`] = stamp(gone.updatedAt);
    this.db.songs = this.db.songs.filter((s) => s.id !== id);
    this.db.setlists.forEach((l) => {
      if (!l.items.some((it) => it.songId === id)) return;
      quitarItems(l, (it) => it.songId === id); l.updatedAt = stamp(l.updatedAt);
    });
    this.db.scores.forEach((p) => { if (p.songId === id) { p.songId = ''; p.updatedAt = stamp(p.updatedAt); } });
    this._persist();
  }
  duplicateSong(id) {
    const s = this.song(id);
    if (!s) return null;
    const copy = JSON.parse(JSON.stringify(s));
    const map = {};
    copy.id = uid(); copy.title += ' (copia)'; delete copy.log; // la historia es de la original
    copy.sections.forEach((sec) => { const n = uid(); map[sec.id] = n; sec.id = n; });
    copy.arrangements.forEach((a) => {
      const oldId = a.id; a.id = uid();
      a.order.forEach((o) => { o.s = map[o.s] || o.s; });
      if (copy.defaultArr === oldId) copy.defaultArr = a.id;
    });
    copy.createdAt = Date.now();
    return this.saveSong(copy);
  }

  // Servicios
  setlists() { return this.db.setlists; }
  setlist(id) { return this.db.setlists.find((l) => l.id === id) || null; }
  newSetlist(partial = {}) {
    const l = { id: uid(), name: '', date: localISO(), time: '', place: '', notes: '', items: [], team: [], createdAt: Date.now(), updatedAt: Date.now(), ...partial };
    ponerIds(l.items); this.db.setlists.push(l); this._persist(); return l;
  }
  saveSetlist(l) { ponerIds(l.items); l.updatedAt = stamp(l.updatedAt); delete this.db.deleted[`setlist:${l.id}`]; const i = this.db.setlists.findIndex((x) => x.id === l.id); if (i >= 0) this.db.setlists[i] = l; else this.db.setlists.push(l); this._persist(); return l; }
  /** Un servicio que nadie más alcanzó a ver se va sin dejar rastro; si ya subió, se borra para todos. */
  descartarSetlist(id) { if (this.db.sync.sent[`setlist:${id}`]) { this.removeSetlist(id); return; } this.db.setlists = this.db.setlists.filter((l) => l.id !== id); this._persist(); }
  removeSetlist(id) {
    const gone = this.setlist(id);
    if (!gone) return;
    this.db.deleted[`setlist:${id}`] = stamp(gone.updatedAt);
    this.db.setlists = this.db.setlists.filter((l) => l.id !== id); this._persist();
  }

  /** Borra una canción, un servicio, una partitura o una ficha y devuelve cómo deshacerlo (también para los demás teléfonos). */
  borrarConVuelta(tipo, id) {
    if (tipo === 'person') return this._borrarFicha(id);
    const guardar = { song: 'saveSong', setlist: 'saveSetlist', score: 'saveScore' }[tipo], quitar = { song: 'removeSong', setlist: 'removeSetlist', score: 'removeScore' }[tipo];
    const x = this[tipo](id); if (!x) return () => {};
    const copia = structuredClone(x), partituras = tipo === 'song' ? this.scoresOf(id).map((p) => p.id) : [];
    const lugares = tipo === 'song' ? this.db.setlists.flatMap((l) => l.items.map((it, i) => ({ l: l.id, i, it: { ...it } })).filter((y) => y.it.songId === id)) : [];
    this[quitar](id);
    return () => {
      if (this[tipo](id)) return;
      copia.updatedAt = Math.max(copia.updatedAt || 0, this.db.deleted[`${tipo}:${id}`] || 0); // más nuevo que el borrado, aunque los relojes no calcen
      this[guardar](copia);
      partituras.forEach((p) => { const s = this.score(p); if (s && !s.songId) this.saveScore({ ...s, songId: id }); });
      const cej = { ...this.db.settings.cejillas };
      for (const { l, i, it } of lugares) {
        const lista = this.setlist(l); if (!lista) continue;
        const nid = uid(); if (it.id in cej) cej[nid] = cej[it.id]; // el id anterior ya quedó anotado como quitado
        lista.items.splice(Math.min(i, lista.items.length), 0, { ...it, id: nid }); lista.orderAt = Date.now(); this.saveSetlist(lista);
      }
      if (lugares.some((y) => y.it.id in cej)) this.setSetting('cejillas', cej);
    };
  }

  // Partituras (aquí solo los datos; el archivo va aparte, ver partituras.js)
  scores() { return this.db.scores; }
  score(id) { return this.db.scores.find((p) => p.id === id) || null; }
  scoresOf(songId) { return this.db.scores.filter((p) => p.songId === songId); }
  saveScore(p) { p.updatedAt = stamp(p.updatedAt); delete this.db.deleted[`score:${p.id}`]; const i = this.db.scores.findIndex((x) => x.id === p.id); if (i >= 0) this.db.scores[i] = p; else this.db.scores.push(p); this._persist(); return p; }
  removeScore(id) {
    const gone = this.score(id);
    if (!gone) return;
    this.db.deleted[`score:${id}`] = stamp(gone.updatedAt);
    this.db.scores = this.db.scores.filter((p) => p.id !== id); this._persist();
  }

  // Equipo (músicos)
  // Quien borró su ficha queda en los cultos pasados, pero no en las listas.
  people() { return this.db.people.filter((p) => !(p.name === 'Antiguo integrante' && !p.roles?.length)); }
  person(id) { return this.db.people.find((p) => p.id === id) || null; }
/** Guarda y comparte. Al compartir a alguien que solo estaba aquí, sus turnos también pasan a verse en todos. */
  savePerson(p) {
    if (!p.id) p.id = uid();
    const nueva = !p.updatedAt;
    p.updatedAt = stamp(p.updatedAt); delete p.role; delete this.db.deleted[`person:${p.id}`];
    const i = this.db.people.findIndex((x) => x.id === p.id); if (i >= 0) this.db.people[i] = p; else this.db.people.push(p);
    if (nueva) this.db.setlists.forEach((l) => { const t = this.turno(l, p.id); if (t && !t.at) { t.at = Date.now(); this.tocar(l); } });
    this._persist(); return p;
  }
  /** Saca de este teléfono una ficha que nunca llegó a la base, sin avisar nada. */
  olvidar(id) { if (this.db.sync.sent[`person:${id}`]) return; this.db.people = this.db.people.filter((x) => x.id !== id); this._persist(); }
  removePerson(id) {
    const p = this.person(id); if (!p) return;
    if (p.updatedAt) this.db.deleted[`person:${id}`] = stamp(p.updatedAt);
    this.db.people = this.db.people.filter((x) => x.id !== id);
    this.db.setlists.forEach((l) => { if (this.turno(l, id)) { this._sacar(l, id); this.tocar(l); } });
    if (this.db.settings.yo === id) delete this.db.settings.yo;
    this._persist();
  }
  /** Elimina una ficha; al deshacer vuelven ella y sus turnos, sin pisar lo que se haya cambiado después. */
  _borrarFicha(id) {
    const p = this.person(id); if (!p) return () => {};
    const copia = structuredClone(p), eraYo = this.db.settings.yo === id;
    const turnos = this.db.setlists.filter((l) => this.turno(l, id)).map((l) => ({ l: l.id, t: { ...this.turno(l, id) } }));
    this.removePerson(id);
    return () => {
      if (this.person(id)) return;
      if (copia.updatedAt) { copia.updatedAt = Math.max(copia.updatedAt, this.db.deleted[`person:${id}`] || 0); this.savePerson(copia); } else this.db.people.push(copia); // la que solo estaba aquí sigue solo aquí
      for (const { l, t } of turnos) {
        const s = this.setlist(l); if (!s || this.turno(s, id)) continue;
        (s.team ||= []).push(t.at ? { ...t, at: Math.max(Date.now(), (s.teamQuitados?.[id] || 0) + 1) } : t); this.saveSetlist(s);
      }
      if (eraYo) this.db.settings.yo = id;
      this._persist();
    };
  }
  /** Quién usa este teléfono, si ya lo dijo. */
  yo() { return this.db.settings.yo ? this.person(this.db.settings.yo) : null; }

  /** Deja constancia de quién hizo algo en una canción o un servicio. Va antes de guardar. */
  anotar(x, k, q) { anotar(x, { p: this.db.settings.yo || '', k, q }); }

  // Versiones anteriores de la letra: las que van en la canción (las ve el equipo) y las de este teléfono.
  anteriores(id) { return juntarVersiones(this.song(id)?.antes, this.versiones(id)); }
  /** Antes de guardar un cambio propio de letra: cómo estaba y quién la cambió viajan con la canción. */
  guardarAntes(song, previo, opciones) {
    this.recordarVersion(previo, opciones);
    const lista = song.antes || [], ya = conVersion(lista, previo, Date.now(), opciones);
    if (ya !== lista) { ya[0].p = this.db.settings.yo || ''; song.antes = ya; }
  }
  versiones(id) { return this.db.settings.versiones?.[id] || []; }
  recordarVersion(song, opciones) {
    const id = song.id, antes = this.versiones(id), ya = conVersion(antes, song, Date.now(), opciones);
    // Sin avisar ni guardar aquí: quien llama guarda enseguida, y a media sincronización no hay que redibujar.
    if (ya !== antes) this.db.settings.versiones = { ...this.db.settings.versiones, [id]: ya };
  }
  recuperarVersion(id, i) {
    const song = this.song(id), v = this.anteriores(id)[i]; if (!song || !v) return false;
    this.guardarAntes(song, song, { siempre: true }); // para poder volver atrás
    recuperar(song, v, { nuevoId: uid, marcar: marcarParte });
    this.anotar(song, 'version', 'recuperó una versión anterior de la letra');
    this.saveSong(song); return true;
  }
  /** Antes de reemplazar una canción con lo que llegó de otro teléfono, se guarda cómo estaba. */
  _fundirRecordando(tipo, dst, src) {
    if (tipo === 'song' && letraDe(dst) !== letraDe(src)) this.recordarVersion(dst);
    return fundir(dst, src);
  }

  // Turnos: quién sirve en cada servicio, en qué, y si puede
  turno(l, pid) { return (l.team || []).find((t) => t.pid === pid) || null; }
  /** Anota o cambia el turno de una persona. cambios: {role, status}. */
  ponerTurno(l, pid, cambios = {}) {
    const antes = this.turno(l, pid), t = { status: 'pending', ...antes, pid, ...cambios };
    if (this.person(pid)?.updatedAt) t.at = Math.max(stamp(antes?.at), (l.teamQuitados?.[pid] || 0) + 1);
    l.team = antes ? l.team.map((x) => (x === antes ? t : x)) : [...(l.team || []), t];
    this._anotarTurno(l, pid, antes, t);
    this.saveSetlist(l); return t;
  }
  _sacar(l, pid) { const t = this.turno(l, pid); if (t?.at) (l.teamQuitados ||= {})[pid] = stamp(t.at); l.team = (l.team || []).filter((x) => x.pid !== pid); }
  quitarTurno(l, pid) {
    const p = this.person(pid); if (p && this.turno(l, pid)) this.anotar(l, `turno:${pid}`, pid === this.db.settings.yo ? 'salió del equipo' : `quitó a ${p.name}`);
    this._sacar(l, pid); this.saveSetlist(l);
  }
  _anotarTurno(l, pid, antes, t) {
    const p = this.person(pid); if (!p || (antes && antes.status === t.status && antes.role === t.role)) return;
    const mio = pid === this.db.settings.yo, rol = t.role ? ` (${t.role})` : '';
    let q;
    if (antes && antes.status === t.status) q = mio ? `ahora va en ${t.role}` : `puso a ${p.name} en ${t.role}`;
    else if (mio) q = t.status === 'no' ? 'avisó que no puede' : t.status === 'yes' ? (antes ? `confirmó que va${rol}` : `se anotó${t.role ? ` en ${t.role}` : ''}`) : `se anotó${t.role ? ` en ${t.role}` : ''}`;
    else q = t.status === 'no' ? `marcó que ${p.name} no puede` : t.status === 'yes' ? `marcó que ${p.name} va${rol}` : `convocó a ${p.name}${rol}`;
    this.anotar(l, `turno:${pid}`, q);
  }

  // Ajustes
  settings() { return this.db.settings; }
  setSetting(k, v) { this.db.settings[k] = v; this._persist(); }

  // Respaldo / compartir
  exportAll() { return { kind: 'cancionero', v: DB_VERSION, exportedAt: new Date().toISOString(), songs: this.db.songs, setlists: this.db.setlists, scores: this.db.scores, people: this.db.people, misNotas: this.db.settings.misNotas || {} }; }
  exportSong(id) { const s = this.song(id); return { kind: 'cancionero', v: DB_VERSION, songs: s ? [{ ...s, log: undefined }] : [], setlists: [], people: [] }; }
  exportSetlist(id) {
    const l = this.setlist(id);
    if (!l) return { kind: 'cancionero', v: DB_VERSION, songs: [], setlists: [], people: [] };
    const ids = new Set(l.items.map((i) => i.songId));
    return { kind: 'cancionero', v: DB_VERSION, songs: this.db.songs.filter((s) => ids.has(s.id)).map((s) => ({ ...s, log: undefined })), setlists: [{ ...l, team: [], teamQuitados: undefined, sonido: undefined, sonidoAt: undefined, programa: undefined, programaAt: undefined, log: undefined }], people: [] };
  }
  /** mode: 'merge' (conserva lo más nuevo) o 'replace'. Devuelve conteos. */
  importBundle(b, mode = 'merge') {
    if (!b || b.kind !== 'cancionero') throw new Error('Archivo no reconocido');
    const res = { songs: 0, setlists: 0, scores: 0, people: 0 };
    // Un respaldo viejo o incompleto no debe romper las pantallas.
    const lista = (x) => (Array.isArray(x) ? x : []).filter((y) => y && typeof y === 'object' && y.id);
    const conId = (x) => lista((Array.isArray(x) ? x : []).map((y) => (y && typeof y === 'object' && !y.id ? { ...y, id: uid() } : y)));
    b = { ...b, people: lista(b.people).filter((p) => typeof p.name === 'string').map((p) => ({ ...p, roles: Array.isArray(p.roles) ? p.roles : [p.role].filter(Boolean) })), scores: lista(b.scores),
      songs: lista(b.songs).filter((s) => typeof s.title === 'string').map((s) => blankSong({ ...s, sections: conId(s.sections).map((x) => ({ ...x, name: x.name || '', text: x.text || '' })), arrangements: conId(s.arrangements).map((a) => ({ ...a, order: Array.isArray(a.order) ? a.order : [] })), tags: Array.isArray(s.tags) ? s.tags : [], key: keyInfo(s.key) ? s.key : 'G', updatedAt: s.updatedAt || Date.now() })),
      setlists: lista(b.setlists).map((l) => ({ name: '', date: localISO(), time: '', place: '', notes: '', team: [], ...l, items: ponerIds((Array.isArray(l.items) ? l.items : []).filter((x) => x && typeof x === 'object')), updatedAt: l.updatedAt || Date.now() })) };
    if (mode === 'replace') { this.db.songs = []; this.db.setlists = []; this.db.scores = []; this.db.people = []; }
    const merge = (list, incoming, key) => {
      for (const it of incoming || []) {
        const i = list.findIndex((x) => x.id === it.id);
        if (i < 0) { list.push(it); res[key]++; }
        else if ((it.updatedAt || 0) > (list[i].updatedAt || 0)) {
          const mio = list[i], tipo = key.slice(0, -1), n = combinar(tipo, it, mio);
          if (key !== 'people' && difiere(n, it)) n.updatedAt = stamp(it.updatedAt);
          list[i] = n; res[key]++;
        } else if (key === 'setlists' && !list[i].team?.length && it.team?.length) { list[i].team = it.team; res[key]++; } // los turnos de antes solo están en el respaldo
      }
    };
    // Importar a propósito algo borrado lo recupera, y también su lugar en los servicios.
    const vuelven = new Set(b.songs.filter((s) => this.db.deleted[`song:${s.id}`]).map((s) => s.id));
    for (const [tipo, list] of [['song', b.songs], ['setlist', b.setlists], ['score', b.scores], ['person', b.people.filter((p) => p.updatedAt)]]) {
      for (const it of list || []) {
        const k = `${tipo}:${it.id}`;
        if (this.db.deleted[k]) { it.updatedAt = stamp(this.db.deleted[k]); delete this.db.deleted[k]; }
      }
    }
    merge(this.db.songs, b.songs, 'songs');
    merge(this.db.setlists, b.setlists, 'setlists');
    if (vuelven.size) for (const r of b.setlists) {
      const l = this.setlist(r.id); if (!l || l === r) continue;
      let n = 0;
      r.items.forEach((it, i) => {
        if (!vuelven.has(it.songId) || !l.quitados?.[it.id]) return;
        l.items.splice(i, 0, { ...it, id: uid() }); n++; // id nuevo: el anterior quedó marcado como quitado
      });
      if (n) { l.orderAt = Date.now(); l.updatedAt = stamp(l.updatedAt); }
    }
    merge(this.db.scores, (b.scores || []).filter((p) => isValid('score', p)), 'scores');
    merge(this.db.people, b.people, 'people');
    // Notas personales: vuelven del respaldo, sin pisar las que ya hay en este teléfono.
    const notas = Object.entries(b.misNotas && typeof b.misNotas === 'object' ? b.misNotas : {}).filter(([, t]) => typeof t === 'string');
    const mias = this.db.settings.misNotas || {};
    res.notas = notas.filter(([k]) => !(k in mias)).length;
    if (notas.length) this.db.settings.misNotas = { ...Object.fromEntries(notas), ...mias };
    this._persist();
    return res;
  }
  // Vacía solo este teléfono: no borra nada de la base, que vuelve a bajar en la próxima sincronización.
  clearAll() { this.db = { ...empty(), settings: this.db.settings }; this._persist(); }

  // ---------- Base compartida (ver sync.js). El número de una persona nunca sale por aquí (ver publica). ----------
  cursor() { return this.db.sync.cursor; }

  /** Lo que cambió aquí y la base todavía no tiene. */
  pending() {
    const { sent } = this.db.sync;
    const out = [];
    for (const [tipo, name] of Object.entries(LISTS)) {
      for (const x of this.db[name]) {
        if (isLocalOnly(tipo, x) || (tipo === 'song' && !sent[`song:${x.id}`] && enBlanco(x)) || sent[`${tipo}:${x.id}`] === x.updatedAt) continue;
        out.push({ tipo, id: x.id, updated_at: x.updatedAt, deleted: false, data: publica(tipo, x) });
      }
    }
    for (const [k, ts] of Object.entries(this.db.deleted)) {
      if (sent[k] === ts) continue;
      const i = k.indexOf(':');
      out.push({ tipo: k.slice(0, i), id: k.slice(i + 1), updated_at: ts, deleted: true, data: null });
    }
    return out;
  }
  markSent(items) {
    for (const it of items) this.db.sync.sent[`${it.tipo}:${it.id}`] = it.updated_at;
    this.flush();
  }

  /** Aplica lo que llegó de la base; gana la versión más nueva. */
  applyRemote(rows) {
    const claves = new Set();
    for (const r of rows) {
      this.db.sync.cursor = Math.max(this.db.sync.cursor, r.seq);
      const name = LISTS[r.tipo];
      if (!name) continue;
      const k = `${r.tipo}:${r.id}`;
      if (r.tipo === 'setlist' && !r.deleted && isValid(r.tipo, r.data)) { ponerIds(r.data.items); if (r.data.quitados) delete r.data.quitados.undefined; }
      const list = this.db[name];
      const i = list.findIndex((x) => x.id === r.id);
      const mine = i >= 0 ? list[i].updatedAt || 0 : this.db.deleted[k] || 0;
      if (r.updated_at < mine) { // lo de aquí es más nuevo: se subirá, con lo que el otro haya agregado
        if (i >= 0 && !r.deleted && isValid(r.tipo, r.data)) {
          const junto = combinar(r.tipo, list[i], r.data);
          if (difiere(junto, list[i])) { junto.updatedAt = stamp(mine); this._fundirRecordando(r.tipo, list[i], junto); claves.add(k); }
        }
        continue;
      }
      if (r.deleted) {
        if (i >= 0) { list.splice(i, 1); claves.add(k); }
        this.db.deleted[k] = r.updated_at;
      } else {
        if (!isValid(r.tipo, r.data)) continue;
        delete this.db.deleted[k];
        // Misma hora y distinto contenido: dos guardaron en el mismo instante y la base se quedó con el otro.
        // También vale si aquí se borró en ese mismo instante: manda la base, o los teléfonos quedan distintos.
        const local = i >= 0 ? publica(r.tipo, list[i]) : {};
        if (r.updated_at > mine || i < 0 || (i >= 0 && !igual(local, { ...r.data, id: r.id, updatedAt: r.updated_at }))) {
          let next = { ...r.data, id: r.id, updatedAt: r.updated_at };
          if (i >= 0) {
            const junto = combinar(r.tipo, next, list[i]);
            if (difiere(junto, next)) junto.updatedAt = stamp(r.updated_at); // hay algo que la base no tiene
            next = junto;
          }
          if (r.tipo === 'setlist') { next.team ||= []; next.date ??= ''; }
          if (r.tipo === 'person' && !next.phone && i >= 0 && list[i].phone) next.phone = list[i].phone; // el que alguien anotó aquí
          if (i >= 0) this._fundirRecordando(r.tipo, list[i], next); else list.push(next);
          claves.add(k);
        }
      }
      this.db.sync.sent[k] = r.updated_at;
    }
    this.flush();
    if (claves.size) { this.completar(); avisar(this.remotos, claves); this.emit(); }
    return claves.size > 0;
  }
}

// ---------- Enlaces para compartir (sin servidor) ----------
const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

export async function encodeShare(bundle) {
  let bytes = new TextEncoder().encode(JSON.stringify(bundle));
  let prefix = 'j';
  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip');
    const w = cs.writable.getWriter(); w.write(bytes); w.close();
    bytes = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    prefix = 'z';
  }
  return prefix + b64(bytes);
}

export async function decodeShare(str) {
  let bytes = unb64(str.slice(1));
  if (str[0] === 'z') {
    const ds = new DecompressionStream('gzip');
    const w = ds.writable.getWriter(); w.write(bytes); w.close();
    bytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** Arma el cuadro listo para dibujar: tono, cejilla, secciones y líneas. */
export function resolveArr(song, arrId) {
  return song.arrangements.find((a) => a.id === arrId) || song.arrangements.find((a) => a.id === song.defaultArr) || song.arrangements[0];
}
