import test from 'node:test';
import assert from 'node:assert/strict';
import { sinIndicacion, conIndicacion, filasDeAcordes, escribirFilas } from '../js/tocar-acordes.js';

test('la indicación va y vuelve sin tocar el resto', () => {
  const t = conIndicacion('suave, solo piano', '[G] [D]');
  assert.deepEqual(sinIndicacion(t), { indicacion: 'suave, solo piano', resto: '[G] [D]' });
  assert.equal(conIndicacion('  ', '[G]'), '[G]');
  assert.equal(conIndicacion('dos veces', ''), '> dos veces');
});

test('una parte sin letra se lee como filas de acordes', () => {
  assert.deepEqual(filasDeAcordes(''), []);
  assert.deepEqual(filasDeAcordes('> suave\n[G] [D]\n\n[Em]'), [['G', 'D'], ['Em']]);
  assert.equal(filasDeAcordes('[G]Santo es el Señor'), null);
  assert.deepEqual(filasDeAcordes('G  D | Em - C', true), [['G', 'D', 'Em', 'C']]);
  assert.equal(filasDeAcordes('G D Em', false), null);
  assert.equal(filasDeAcordes('suave y lento', true), null);
  assert.equal(escribirFilas([['G', 'D'], [], ['Em']]), '[G] [D]\n[Em]');
});
