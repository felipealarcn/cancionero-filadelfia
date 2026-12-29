import test from 'node:test';
import assert from 'node:assert/strict';
import { puestosLibres } from '../js/historial.js';
const t = (pid, role, status = 'yes') => ({ pid, role, status });
test('quien avisa que no puede deja su puesto libre, salvo que otro lo cubra', () => {
  const l = { id: 'a', date: '2027-01-03', team: [t('tomas', 'Batería', 'no'), t('ana', 'Coros', 'no'), t('eva', 'Coros', 'pending'), t('leo', '', 'no')] };
  assert.deepEqual(puestosLibres([l], l), [{ rol: 'Batería', no: ['tomas'] }]);
});
test('también lo que suele haber, y nada si todavía no hay equipo', () => {
  const antes = ['2026-12-06', '2026-12-13'].map((date, i) => ({ id: `x${i}`, date, team: [t('b', 'Bajo'), t('g', 'Guitarra')] }));
  assert.deepEqual(puestosLibres(antes, { id: 'n', date: '2027-01-03', team: [t('g', 'Guitarra')] }), [{ rol: 'Bajo', no: [] }]);
  assert.deepEqual(puestosLibres(antes, { id: 'n', date: '2027-01-03', team: [] }), []);
});
