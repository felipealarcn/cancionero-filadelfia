import test from 'node:test';
import assert from 'node:assert/strict';
import { calza, cuantos } from '../js/ui.js';
test('busca palabras sueltas, sin tildes, en cualquier orden y con espacios de más', () => {
  const t = 'Cuán grande es Él Carl Boberg himno';
  for (const q of ['cuan grande ', 'boberg cuan', ' EL ', 'grande  himno', '']) assert.ok(calza(t, q), q);
  assert.ok(!calza(t, 'cuan pequeño'));
});
test('singular y plural', () => { assert.equal(cuantos(1, 'cambio', 'cambios'), '1 cambio'); assert.equal(cuantos(0, 'cambio', 'cambios'), '0 cambios'); });
