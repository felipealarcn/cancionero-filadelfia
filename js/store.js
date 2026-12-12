// Datos del cancionero. El almacenamiento es un adaptador: {load(): db|null|Promise, save(db)}.
// Hoy: localStorage. Mañana: Supabase u otro, sin tocar las vistas.
import { uid } from './chordpro.js';
import { localISO } from './dates.js';

export const DB_VERSION = 1;

export class LocalStorageAdapter {
  constructor(key = 'cancionero.v1') { this.key = key; }
  load() { try { return JSON.parse(localStorage.getItem(this.key)); } catch { return null; } }
  save(db) { localStorage.setItem(this.key, JSON.stringify(db)); }
}

export class MemoryAdapter {
  constructor(db = null) { this.db = db; }
  load() { return this.db; }
  save(db) { this.db = JSON.parse(JSON.stringify(db)); }
}

export const DEFAULT_SETTINGS = {
  theme: 'auto', notation: 'abc', fontSize: 20, showChords: true, nashville: false,
  repeats: 'label', columns: 1, scrollSpeed: 28, showNotes: true,
};

const empty = () => ({ v: DB_VERSION, songs: [], setlists: [], people: [], settings: { ...DEFAULT_SETTINGS } });

export function newArrangement(song, name = 'Como la cantamos') {
  return {
    id: uid(), name, key: song.key || 'G', capo: 0, bpm: song.bpm || 0, lead: '', notes: '',
    order: song.sections.map((s) => ({ s: s.id, note: '' })),
  };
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

export class Store {
  constructor(adapter = new LocalStorageAdapter()) {
    this.adapter = adapter;
    this.db = empty();
    this.listeners = new Set();
    this._t = null;
    this.ready = Promise.resolve(adapter.load()).then((d) => {
      if (d && d.songs) this.db = { ...empty(), ...d, settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) } };
      this.emit();
    });
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((f) => f()); }
  _persist() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.flush(), 250);
    this.emit();
  }
  flush() { clearTimeout(this._t); try { this.adapter.save(this.db); } catch (e) { console.error('No se pudo guardar', e); } }

  // Canciones
  songs() { return this.db.songs; }
  song(id) { return this.db.songs.find((s) => s.id === id) || null; }
  saveSong(song) {
    song.updatedAt = Date.now();
    const i = this.db.songs.findIndex((s) => s.id === song.id);
    if (i >= 0) this.db.songs[i] = song; else this.db.songs.push(song);
    this._persist();
    return song;
  }
  removeSong(id) {
    this.db.songs = this.db.songs.filter((s) => s.id !== id);
    this.db.setlists.forEach((l) => { l.items = l.items.filter((it) => it.songId !== id); });
    this._persist();
  }
  duplicateSong(id) {
    const s = this.song(id);
    if (!s) return null;
    const copy = JSON.parse(JSON.stringify(s));
    const map = {};
    copy.id = uid(); copy.title += ' (copia)';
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
    this.db.setlists.push(l); this._persist(); return l;
  }
  saveSetlist(l) { l.updatedAt = Date.now(); const i = this.db.setlists.findIndex((x) => x.id === l.id); if (i >= 0) this.db.setlists[i] = l; else this.db.setlists.push(l); this._persist(); return l; }
  removeSetlist(id) { this.db.setlists = this.db.setlists.filter((l) => l.id !== id); this._persist(); }

  // Equipo (músicos)
  people() { return this.db.people; }
  person(id) { return this.db.people.find((p) => p.id === id) || null; }
  savePerson(p) { if (!p.id) p.id = uid(); const i = this.db.people.findIndex((x) => x.id === p.id); if (i >= 0) this.db.people[i] = p; else this.db.people.push(p); this._persist(); return p; }
  removePerson(id) { this.db.people = this.db.people.filter((p) => p.id !== id); this.db.setlists.forEach((l) => { l.team = (l.team || []).filter((t) => t.pid !== id); }); this._persist(); }

  // Ajustes
  settings() { return this.db.settings; }
  setSetting(k, v) { this.db.settings[k] = v; this._persist(); }

  // Respaldo / compartir
  exportAll() { return { kind: 'cancionero', v: DB_VERSION, exportedAt: new Date().toISOString(), songs: this.db.songs, setlists: this.db.setlists, people: this.db.people }; }
  exportSong(id) { const s = this.song(id); return { kind: 'cancionero', v: DB_VERSION, songs: s ? [s] : [], setlists: [], people: [] }; }
  exportSetlist(id) {
    const l = this.setlist(id);
    if (!l) return { kind: 'cancionero', v: DB_VERSION, songs: [], setlists: [], people: [] };
    const ids = new Set(l.items.map((i) => i.songId));
    return { kind: 'cancionero', v: DB_VERSION, songs: this.db.songs.filter((s) => ids.has(s.id)), setlists: [{ ...l, team: [] }], people: [] };
  }
  /** mode: 'merge' (conserva lo más nuevo) o 'replace'. Devuelve conteos. */
  importBundle(b, mode = 'merge') {
    if (!b || b.kind !== 'cancionero') throw new Error('Archivo no reconocido');
    const res = { songs: 0, setlists: 0, people: 0 };
    if (mode === 'replace') { this.db.songs = []; this.db.setlists = []; this.db.people = []; }
    const merge = (list, incoming, key) => {
      for (const it of incoming || []) {
        const i = list.findIndex((x) => x.id === it.id);
        if (i < 0) { list.push(it); res[key]++; }
        else if ((it.updatedAt || 0) > (list[i].updatedAt || 0)) { list[i] = it; res[key]++; }
      }
    };
    merge(this.db.songs, b.songs, 'songs');
    merge(this.db.setlists, b.setlists, 'setlists');
    merge(this.db.people, b.people, 'people');
    this._persist();
    return res;
  }
  clearAll() { this.db = { ...empty(), settings: this.db.settings }; this._persist(); }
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
