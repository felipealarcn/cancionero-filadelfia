import test from 'node:test';
import assert from 'node:assert/strict';
import { puestosLibres, porRol } from '../js/historial.js';
import { desdeEquipo } from '../js/sonido.js';
const role = 'Guitarra + Voz principal + Dirección';
test('quien hace tres cosas cubre las tres y suma en cada una', () => {
  const antes = ['2026-12-06', '2026-12-13'].map((date, i) => ({ id: `x${i}`, date, team: [{ pid: 'a', role: 'Guitarra', status: 'yes' }, { pid: 'b', role: 'Dirección', status: 'yes' }] }));
  assert.deepEqual(puestosLibres(antes, { id: 'n', date: '2027-01-03', team: [{ pid: 'a', role, status: 'yes' }] }), []);
  assert.equal(porRol([{ t: { role } }]).length, 3);
});
test('en la mesa de sonido: un micrófono para la voz y un cable para la guitarra', () => {
  const r = desdeEquipo({ team: [{ pid: 'a', role, status: 'yes' }] }, () => ({}));
  assert.deepEqual(r.map((x) => [x.detalle, x.que]), [['Voz principal + Dirección', 'Micrófono y cable'], ['Guitarra', 'Cable del instrumento']]);
});
