// Tres teléfonos haciendo cambios (con borrar y deshacer) al azar (con semilla, así falla siempre igual) terminan iguales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong, marcarDato, marcarParte, quitarItems } from '../js/store.js';
import { syncOnce } from '../js/sync.js';

test('cambios al azar en tres teléfonos: quedan iguales y sin nada pendiente', async () => {
const real = Date.now;
try {
const norm = (v) => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, norm(v[k])])) : v;
let fallas = 0; const tipos = {};
for (let semilla = 1; semilla <= 80; semilla++) {
  let x = semilla * 7919; const az = (n) => { x = (x * 48271) % 2147483647; return x % n; };
  let t = 1798400000000; Date.now = () => (t += 1 + az(3));
  const rows = new Map(); let seq = 0;
  const api = { leer: async (d) => structuredClone([...rows.values()].filter((r) => r.seq > d).sort((a, b) => a.seq - b.seq)),
    subir: async (items) => { for (const it of items) { const k = it.tipo+':'+it.id; if (rows.has(k) && it.updated_at <= rows.get(k).updated_at) continue; rows.set(k, structuredClone({ ...it, seq: ++seq })); } } };
  const T = [new Store(new MemoryAdapter()), new Store(new MemoryAdapter()), new Store(new MemoryAdapter())]; for (const s of T) await s.ready;
  const [a, b, c] = T;
  const p1 = a.savePerson({ name: 'Ana', roles: ['Soprano'] }), p2 = a.savePerson({ name: 'Beto', roles: ['Bajo'] });
  const c1 = a.saveSong(blankSong({ title: 'Una', sections: [{ id: 'v', name: 'V', text: 'hola' }] })), c2 = a.saveSong(blankSong({ title: 'Dos' }));
  const l0 = a.newSetlist({ name: 'Culto', date: '2027-01-03', items: [{ id: 'i1', songId: c1.id }, { id: 'i2', songId: c2.id }] });
  await syncOnce(a, api); await syncOnce(b, api); await syncOnce(c, api);
  a.setSetting('yo', p1.id); b.setSetting('yo', p2.id);
  const traza = [];
  for (let paso = 0; paso < 40; paso++) {
    const s = T[az(3)], l = s.setlist(l0.id), op = az(12); traza.push(op);
    if (op === 0 && l.items.length) { const it = l.items[az(l.items.length)]; it.key = ['C','D','E'][az(3)]; it.keyAt = Date.now(); s.anotar(l, 'tono:'+it.id, 'puso tono '+it.key); s.saveSetlist(l); }
    else if (op === 1 && l.items.length) { const it = l.items[az(l.items.length)]; it.lead = [p1.id,p2.id,''][az(3)]; it.leadAt = Date.now(); s.saveSetlist(l); }
    else if (op === 2) { const p = [p1,p2][az(2)]; s.ponerTurno(l, p.id, { status: ['yes','no','pending'][az(3)], role: 'Coros' }); }
    else if (op === 3) { s.quitarTurno(l, [p1,p2][az(2)].id); }
    else if (op === 4) { l.items.push({ id: 'n'+semilla+'-'+paso, songId: c1.id }); s.saveSetlist(l); }
    else if (op === 5 && l.items.length) { const it = l.items[az(l.items.length)]; quitarItems(l, (y) => y === it); s.saveSetlist(l); }
    else if (op === 6) { l.name = 'Culto '+az(9); marcarDato(l, 'name'); s.anotar(l, 'dato:name', 'cambió el nombre'); s.saveSetlist(l); }
    else if (op === 7) { const g = s.song(c1.id); if (g?.sections[0]) { g.sections[0].text = 'letra '+az(99); marcarParte(g.sections[0]); s.anotar(g, 'letra', 'cambió la letra'); s.saveSong(g); } }
    else if (op === 8 && s.versiones(c1.id).length) { s.recuperarVersion(c1.id, 0); }
    else if (op === 9 && s.song(c2.id)) { const g = s.song(c2.id); g.title = 'Dos '+az(9); marcarDato(g, 'title'); s.saveSong(g); }
    else await syncOnce(s, api);
  }
  for (let i = 0; i < 6; i++) { await syncOnce(a, api); await syncOnce(b, api); await syncOnce(c, api); }
  const foto = (s) => JSON.stringify(norm({ songs: [...s.songs()].sort((p, q) => p.id.localeCompare(q.id)), l: s.setlists() }));
  const probs = [];
  if (foto(a) !== foto(b) || foto(a) !== foto(c)) probs.push('distintos');
  if (a.pending().length || b.pending().length || c.pending().length) probs.push('pendientes');
  const l = a.setlist(l0.id) || { items: [], log: [] };
  if (new Set(l.items.map((i) => i.id)).size !== l.items.length) probs.push('duplicados');
  if ((l.log||[]).length > 30) probs.push('log largo');
  if (probs.length) { fallas++; for (const p of probs) (tipos[p] ||= []).push(semilla); }
}
assert.deepEqual(tipos, {});
} finally { Date.now = real; }
});
