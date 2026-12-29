import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasPorMarcar, marcar, porDisponibilidad, calzarTurnos } from '../js/disponibilidad.js';
import { publica, Store, MemoryAdapter } from '../js/store.js';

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

test('avisa qué puesto de siempre no cubre nadie de los que pueden, y quién no ha respondido', async () => {
  const { sinCubrir, sinResponder } = await import('../js/disponibilidad.js');
  const s = (date) => ({ date, team: [{ role: 'Batería', status: 'yes' }, { role: 'Guitarra', status: 'yes' }] });
  const hist = [s('2027-01-03'), s('2027-01-10')];
  assert.deepEqual(sinCubrir(hist, [{ roles: ['Guitarra'] }], '2027-01-17'), ['Batería']);
  assert.deepEqual(sinCubrir(hist, [], '2027-01-17'), []);
  assert.deepEqual(sinCubrir(hist.slice(1), [{ roles: [] }], '2027-01-17'), []);
  assert.deepEqual(sinResponder([{ id: 1, disp: { '2027-01-17': 'no' } }, { id: 2 }], ['2027-01-17']).map((p) => p.id), [2]);
});

test('se marca hasta completar el semestre, con al menos tres meses por delante', async () => {
  const { fechasDelSemestre } = await import('../js/disponibilidad.js');
  const f = fechasDelSemestre('2026-12-29', []);
  assert.equal(f[0], '2027-01-03'); assert.equal(f.at(-1), '2027-06-27'); assert.equal(f.length, 26);
  assert.equal(fechasDelSemestre('2027-03-30', []).at(-1), '2027-06-27');
  assert.equal(fechasDelSemestre('2027-05-10', []).at(-1), '2027-12-26');
  for (let i = 0; i < 400; i++) { const d = new Date(2027, 0, 1 + i, 12), h = d.toISOString().slice(0, 10), l = fechasDelSemestre(h, []); assert.ok(l.length >= 13 && l.length <= 40, h + l.length); assert.match(l.at(-1), /-(06|12)-/); }
});

test('«No puedo» en el calendario saca del culto de ese día, y se puede deshacer', async () => {
  const st = new Store(new MemoryAdapter()); await st.ready;
  st.savePerson({ id: 'a', name: 'Ana', roles: ['Bajo'] }); st.setSetting('yo', 'a');
  const l = st.newSetlist({ id: 'l', date: '2027-01-03' }), otro = st.newSetlist({ id: 'm', date: '2027-01-10' }), t = () => st.turno(st.setlist('l'), 'a');
  st.ponerTurno(l, 'a', { role: 'Bajo', status: 'yes' }); st.ponerTurno(otro, 'a', { role: 'Bajo', status: 'yes' });
  const r = calzarTurnos(st, 'a', '2027-01-03', 'si', 'no');
  assert.equal(t().status, 'no'); assert.equal(t().role, 'Bajo'); assert.equal(st.turno(otro, 'a').status, 'yes');
  r.deshacer(); assert.equal(t().status, 'yes');
  calzarTurnos(st, 'a', '2027-01-03', 'si', 'no'); calzarTurnos(st, 'a', '2027-01-03', 'no', 'si');
  assert.equal(t().status, 'pending'); // vuelve, pero falta que confirme
  assert.equal(calzarTurnos(st, 'a', '2027-01-03', '', 'si').hechos.length, 0);
  // avisó sin estar convocado: al arrepentirse queda como si nada, y no se convoca solo
  st.quitarTurno(st.setlist('l'), 'a'); st.ponerTurno(st.setlist('l'), 'a', { role: '', status: 'no' });
  const q = calzarTurnos(st, 'a', '2027-01-03', 'no', ''); assert.equal(t(), null); q.deshacer(); assert.equal(t().status, 'no');
});
