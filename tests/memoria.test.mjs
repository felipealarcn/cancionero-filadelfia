import test from 'node:test';
import assert from 'node:assert/strict';
import { anotar, juntarLog, novedades, sinVer, fotoCancion, cambios, cuando } from '../js/memoria.js';
import { Store, MemoryAdapter, combinar, blankSong } from '../js/store.js';

test('anotar junta lo repetido y respeta el tope', () => {
  const x = {};
  anotar(x, { p: 'a', k: 'letra', q: 'cambió la letra', a: 1000 });
  anotar(x, { p: 'a', k: 'letra', q: 'cambió la letra', a: 2000 });
  assert.equal(x.log.length, 1);
  anotar(x, { p: 'b', k: 'letra', q: 'cambió la letra', a: 3000 });
  assert.equal(x.log.length, 2);
  for (let i = 0; i < 50; i++) anotar(x, { p: 'a', k: `t${i}`, q: 'x', a: 4000 + i });
  assert.equal(x.log.length, 30);
});

test('juntar dos teléfonos no pierde anotaciones ni las duplica', () => {
  const a = [{ a: 1, p: 'a', k: 'k', q: 'uno' }], b = [...a, { a: 2, p: 'b', k: 'k', q: 'dos' }];
  assert.deepEqual(juntarLog(a, b).map((e) => e.q), ['uno', 'dos']);
  const s = blankSong({ title: 'X' });
  const r = combinar('song', { ...s, log: a }, { ...s, log: [{ a: 5, p: 'c', k: 'k', q: 'tres' }] });
  assert.deepEqual(r.log.map((e) => e.q), ['uno', 'tres']);
});

test('los turnos quedan anotados con quién los marcó', async () => {
  const st = new Store(new MemoryAdapter()); await st.ready;
  const yo = st.savePerson({ name: 'Ana Rojas', roles: ['Soprano'] }), otro = st.savePerson({ name: 'Beto Soto', roles: ['Bajo'] });
  st.setSetting('yo', yo.id);
  const l = st.newSetlist({ name: 'Culto' });
  st.ponerTurno(l, otro.id, { role: 'Bajo' });
  st.ponerTurno(l, yo.id, { role: 'Soprano', status: 'yes' });
  st.ponerTurno(l, yo.id, { status: 'no' });
  const textos = st.setlist(l.id).log.map((e) => e.q);
  assert.ok(textos.includes('convocó a Beto Soto (Bajo)'), textos.join());
  assert.ok(textos.includes('avisó que no puede'), textos.join());
  assert.equal(textos.filter((t) => t.includes('se anotó')).length, 0, 'lo último reemplaza a lo anterior');
  st.quitarTurno(st.setlist(l.id), otro.id);
  assert.ok(st.setlist(l.id).log.some((e) => e.q === 'quitó a Beto Soto'));
});

test('novedades ordena y separa lo que hicieron otros', () => {
  const n = novedades([{ id: 's', title: 'Canción', log: [{ a: 10, p: 'a', k: 'letra', q: 'x' }] }], [{ id: 'l', name: 'Culto', date: '2027-01-03', log: [{ a: 20, p: 'b', k: 'datos', q: 'y' }] }]);
  assert.deepEqual(n.map((e) => e.tipo), ['setlist', 'song']);
  assert.equal(sinVer(n, 5, 'b').length, 1);
  assert.equal(sinVer(n, 15, '').length, 1);
});

test('cambios de una canción', () => {
  const s = blankSong({ title: 'X', sections: [{ id: 'a', name: 'Coro', text: 'hola mundo' }] });
  const f = fotoCancion(s);
  assert.deepEqual(cambios(f, s), []);
  s.sections[0].text = '[G]hola mundo';
  assert.deepEqual(cambios(f, s), [['acordes', 'puso los acordes']]);
});

test('cuando', () => {
  const ahora = new Date(2026, 11, 27, 18, 0).getTime();
  assert.equal(cuando(ahora, ahora), 'recién');
  assert.equal(cuando(ahora - 5 * 60000, ahora), 'hace 5 min');
  assert.equal(cuando(ahora - 3 * 3600000, ahora), 'hace 3 h');
  assert.equal(cuando(ahora - 24 * 3600000, ahora), 'ayer');
});

test('lo reemplazado no reaparece al juntar con lo que ya estaba arriba', () => {
  const nube = {}; anotar(nube, { p: 'a', k: 'letra', q: 'cambió la letra', a: 1000 });
  const mio = structuredClone(nube); anotar(mio, { p: 'a', k: 'letra', q: 'cambió la letra', a: 2000 });
  assert.equal(juntarLog(mio.log, nube.log).length, 1);
  assert.equal(juntarLog(nube.log, mio.log).length, 1);
});

import { paraMi } from '../js/memoria.js';
test('lo que otro hizo sobre mí va en segunda persona', () => {
  assert.equal(paraMi('convocó a Ana Rojas (Bajo)', 'Ana Rojas'), 'te convocó (Bajo)');
  assert.equal(paraMi('marcó que Ana Rojas va', 'Ana Rojas'), 'marcó que vas');
  assert.equal(paraMi('puso a Ana Rojas a cantar «Santo»', 'Ana Rojas'), 'te puso a cantar «Santo»');
  assert.equal(paraMi('convocó a Beto', 'Ana Rojas'), 'convocó a Beto');
});

// Dos teléfonos de verdad: cambios a la vez, por la misma base falsa, hasta que se ponen de acuerdo.
test('dos teléfonos: quién canta, turnos, ensayo e historial quedan iguales en ambos', async () => {
  const { syncOnce } = await import('../js/sync.js');
  const rows = new Map(); let seq = 0;
  const api = {
    leer: async (desde) => structuredClone([...rows.values()].filter((r) => r.seq > desde).sort((a, b) => a.seq - b.seq)),
    subir: async (items) => { for (const it of items) { const k = `${it.tipo}:${it.id}`; if (rows.has(k) && it.updated_at <= rows.get(k).updated_at) continue; rows.set(k, structuredClone({ ...it, seq: ++seq })); } },
  };
  const tel = async () => { const s = new Store(new MemoryAdapter()); await s.ready; return s; };
  const a = await tel(), b = await tel();
  const ana = a.savePerson({ name: 'Ana', roles: ['Soprano'] }), beto = a.savePerson({ name: 'Beto', roles: ['Bajo'] });
  const c1 = a.saveSong(blankSong({ title: 'Una' })), c2 = a.saveSong(blankSong({ title: 'Dos' }));
  const l = a.newSetlist({ name: 'Culto', date: '2027-01-03', items: [{ id: 'i1', songId: c1.id, key: '', note: '' }, { id: 'i2', songId: c2.id, key: '', note: '' }] });
  await syncOnce(a, api); await syncOnce(b, api);
  a.setSetting('yo', ana.id); b.setSetting('yo', beto.id);
  // A la vez, sin verse: Ana dice que canta la primera y confirma; Beto pone quién canta la segunda y avisa que no puede.
  const la = a.setlist(l.id), lb = b.setlist(l.id);
  Object.assign(la.items[0], { lead: ana.id, leadAt: Date.now(), key: 'E', keyAt: Date.now() });
  a.anotar(la, 'voz:i1', 'puso a Ana a cantar «Una»'); a.ponerTurno(la, ana.id, { role: 'Soprano', status: 'yes', listo: 'x|y' });
  Object.assign(lb.items[1], { lead: beto.id, leadAt: Date.now() });
  b.anotar(lb, 'voz:i2', 'puso a Beto a cantar «Dos»'); b.ponerTurno(lb, beto.id, { role: 'Bajo', status: 'no' });
  for (let i = 0; i < 3; i++) { await syncOnce(a, api); await syncOnce(b, api); }
  for (const s of [a, b]) {
    const x = s.setlist(l.id);
    assert.deepEqual(x.items.map((i) => [i.lead, i.key]), [[ana.id, 'E'], [beto.id, '']]);
    assert.deepEqual(x.team.map((t) => [t.pid, t.status]).sort(), [[ana.id, 'yes'], [beto.id, 'no']].sort());
    assert.equal(x.team.find((t) => t.pid === ana.id).listo, 'x|y');
    assert.equal(x.log.filter((e) => e.k.startsWith('voz:')).length, 2);
    assert.equal(x.log.filter((e) => e.k.startsWith('turno:')).length, 2);
    assert.equal(s.pending().length, 0, 'nada quedó sin subir');
  }
  assert.deepEqual(a.setlist(l.id).log, b.setlist(l.id).log);
});

test('un historial dañado se salta en vez de romper la pantalla', async () => {
  const { anotaciones } = await import('../js/memoria.js');
  for (const log of ['abc', 5, {}, null, undefined]) assert.deepEqual(anotaciones({ log }), []);
  assert.deepEqual(anotaciones({ log: [null, 'x', { a: 1 }, { a: 2, q: 'bien' }] }).map((e) => e.q), ['bien']);
});

test('dos con el mismo nombre de pila no se confunden', async () => {
  const { corto } = await import('../js/roles.js');
  const { paraMi } = await import('../js/memoria.js');
  const g = [{ id: '1', name: 'Ana Rojas' }, { id: '2', name: 'Ána Soto' }, { id: '3', name: 'Beto Díaz' }];
  assert.deepEqual(g.map((p) => corto(p, g)), ['Ana R.', 'Ána S.', 'Beto']);
  assert.equal(paraMi('puso a Ana Rojas a cantar «Una»', 'Ana Rojas'), 'te puso a cantar «Una»');
  assert.equal(paraMi('puso a Ana Soto a cantar «Una»', 'Ana Rojas'), 'puso a Ana Soto a cantar «Una»');
});

test('todo lo que la app anota se puede decir en segunda persona', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const tu = readFileSync(new URL('../js/views/novedades.js', import.meta.url), 'utf8').match(/const TU = \[([\s\S]*?)\]\];/)[1];
  const reglas = [...tu.matchAll(/\/\^([^/]+)\//g)].map((m) => new RegExp(`^${m[1]}`));
  const frases = [];
  for (const d of ['../js/', '../js/views/']) for (const f of readdirSync(new URL(d, import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const t = readFileSync(new URL(d + f, import.meta.url), 'utf8');
    for (const m of t.matchAll(/anotar\((?:[^()]|\([^()]*\))*?['`]((?:cambió|puso|agregó|quitó|creó|ordenó|copió|volvió|recuperó|confirmó|avisó|salió|convocó|marcó|ya ensayó|[a-záéíóúñ]+ó) [^'`]*)['`]/g)) frases.push(m[1]);
  }
  assert.ok(frases.length > 8, 'encontró las frases');
  assert.deepEqual(frases.filter((q) => !reglas.some((r) => r.test(q))), []);
});
