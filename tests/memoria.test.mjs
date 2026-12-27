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
  assert.equal(paraMi('puso a Ana a cantar «Santo»', 'Ana Rojas'), 'te puso a cantar «Santo»');
  assert.equal(paraMi('convocó a Beto', 'Ana Rojas'), 'convocó a Beto');
});
