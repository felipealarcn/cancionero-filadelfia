import test from 'node:test';
import assert from 'node:assert/strict';
import { proximoDe, equipoAnterior } from '../js/historial.js';
test('próximo servicio de cada persona', () => {
  const s = [{ date: '2026-12-20', team: [{ pid: 'a' }] }, { date: '2027-01-10', team: [{ pid: 'a', status: 'yes' }] }, { date: '2026-12-27', team: [{ pid: 'a' }, { pid: 'b', status: 'no' }] }, { date: '2026-12-24' }, { team: [{ pid: 'c' }] }];
  assert.equal(proximoDe(s, 'a', '2026-12-22').l.date, '2026-12-27');
  assert.equal(proximoDe(s, 'a', '2026-12-27').status, 'pending');
  assert.equal(proximoDe(s, 'b', '2026-12-22').status, 'no');
  assert.equal(proximoDe(s, 'b', '2026-12-28'), null);
  assert.equal(proximoDe(s, 'c', '2026-12-22'), null);
});
test('equipo del servicio anterior', () => {
  const t = [{ pid: 'a' }], l = { id: 'x', date: '2026-12-27', team: [] };
  const s = [l, { id: '1', date: '2026-12-13', team: t }, { id: '2', date: '2026-12-20', team: t }, { id: '3', date: '2026-12-24', team: [] }, { id: '4', date: '2027-01-03', team: t }];
  assert.equal(equipoAnterior(s, l).id, '2');
  assert.equal(equipoAnterior([l], l), null);
});
