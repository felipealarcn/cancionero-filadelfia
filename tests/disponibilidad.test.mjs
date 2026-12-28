import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasPorMarcar, marcar, porDisponibilidad } from '../js/disponibilidad.js';
import { publica } from '../js/store.js';

test('domingos que vienen más los cultos entre semana', () => {
  const f = fechasPorMarcar('2026-12-28', [{ date: '2026-12-31' }, { date: '2026-12-01' }], 3);
  assert.deepEqual(f, ['2026-12-31', '2027-01-03', '2027-01-10', '2027-01-17']);
  assert.equal(fechasPorMarcar('2027-01-03', [], 1)[0], '2027-01-03');
});
test('marcar, desmarcar y olvidar lo pasado', () => {
  assert.deepEqual(marcar({ '2026-01-01': 'si' }, '2027-01-03', 'no', '2026-12-28'), { '2027-01-03': 'no' });
  assert.deepEqual(marcar({ '2027-01-03': 'no' }, '2027-01-03', 'no', '2026-12-28'), {});
});
test('quienes pueden van primero', () => {
  const g = [{ n: 'no', disp: { x: 'no' } }, { n: 'sin' }, { n: 'si', disp: { x: 'si' } }];
  assert.deepEqual(porDisponibilidad(g, 'x').map((p) => p.n), ['si', 'sin', 'no']);
});
test('la disponibilidad sale del teléfono, el número nunca', () => {
  const d = publica('person', { id: 'a', name: 'A', phone: '569', disp: { '2027-01-03': 'si' }, updatedAt: 1 });
  assert.deepEqual(d.disp, { '2027-01-03': 'si' }); assert.equal(d.phone, undefined);
});

test('por mes, y «puedo todo el mes» no cambia lo que ya se dijo', async () => {
  const { porMes, marcarLibres } = await import('../js/disponibilidad.js');
  assert.deepEqual(porMes(['2027-01-24', '2027-01-31', '2027-02-07']), [['2027-01', ['2027-01-24', '2027-01-31']], ['2027-02', ['2027-02-07']]]);
  assert.deepEqual(marcarLibres({ '2027-01-24': 'no' }, ['2027-01-24', '2027-01-31'], '2027-01-01'), { '2027-01-24': 'no', '2027-01-31': 'si' });
});
