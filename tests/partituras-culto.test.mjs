// Las partituras de cada quien para el culto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esDeMiRol, delCulto, sinPartitura } from '../js/partituras.js';
const p = (id, songId, instrument) => ({ id, songId, instrument });
const culto = { items: [{ songId: 'b' }, { songId: 'a' }, { songId: 'b' }] };
const todas = [p('va', 'a', 'Violín'), p('vb', 'b', 'Violín'), p('pa', 'a', 'Piano'), p('x', 'z', 'Violín')];

test('el teclado lee las de piano y las voces las de voz', () => {
  assert.ok(esDeMiRol('Piano', ['Teclado'])); assert.ok(esDeMiRol('Voz', ['Soprano'])); assert.ok(!esDeMiRol('Violín', ['Batería']));
});
test('la violinista ve las suyas, en el orden del culto y sin repetir', () => {
  const r = delCulto(culto, todas, ['Violín']); assert.deepEqual(r.lista.map((x) => x.id), ['vb', 'va']); assert.equal(r.mias, 2);
});
test('sin partituras de mi instrumento se muestran todas, sin contarlas como mías', () => {
  const r = delCulto(culto, todas, ['Batería']); assert.equal(r.mias, 0); assert.equal(r.lista.length, 3);
  assert.deepEqual(delCulto(undefined, todas, []).lista, []);
});
test('se avisa qué canciones no tienen partitura para quien va a leerla', () => {
  const l = { ...culto, team: [{ pid: 'v', status: 'yes' }, { pid: 'f', role: 'Flauta' }, { pid: 'n', role: 'Violín', status: 'no' }] };
  const gente = [{ id: 'v', roles: ['Violín'] }];
  assert.deepEqual(sinPartitura(l, todas, gente), [{ instrumento: 'Flauta', faltan: ['b', 'a'] }]);
  assert.deepEqual(sinPartitura(l, [p('va', 'a', 'Violín')], gente)[0], { instrumento: 'Violín', faltan: ['b'] });
  assert.deepEqual(sinPartitura({ items: culto.items, team: [] }, [], gente), []);
});
