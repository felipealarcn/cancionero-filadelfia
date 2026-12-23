import test from 'node:test';
import assert from 'node:assert/strict';
import { localISO, proximaIgual, domingoLibre } from '../js/dates.js';

test('localISO usa la fecha local aunque en UTC ya sea otro día', () => {
  assert.equal(localISO(new Date(2026, 11, 12, 23, 45)), '2026-12-12');
  assert.equal(localISO(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
});

test('duplicar un servicio pasado cae en el próximo mismo día', () => {
  assert.equal(proximaIgual('2026-12-20', '2026-12-22'), '2026-12-27'); // domingo → domingo
  assert.equal(proximaIgual('2026-12-15', '2026-12-22'), '2026-12-22'); // martes: hoy sirve
  assert.equal(proximaIgual('2026-12-27', '2026-12-22'), '2026-12-27'); // futura: no cambia
  assert.equal(proximaIgual('2026-12-30', '2027-01-01'), '2027-01-06'); // cruza el año
  assert.equal(proximaIgual('', '2026-12-22'), '2026-12-22');
});

test('el servicio nuevo propone el primer domingo sin servicio', () => {
  assert.equal(domingoLibre([], '2026-12-22'), '2026-12-27');
  assert.equal(domingoLibre([], '2026-12-27'), '2026-12-27');
  assert.equal(domingoLibre(['2026-12-27', '2027-01-03'], '2026-12-22'), '2027-01-10');
});
