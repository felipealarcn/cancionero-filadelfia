import test from 'node:test';
import assert from 'node:assert/strict';
import { desdeEquipo, porCanal, repetidos, anterior, texto, noVan } from '../js/sonido.js';
import { combinar } from '../js/store.js';

const l = { id: 'a', name: 'Culto', date: '2027-01-10', team: [{ pid: 'g', role: 'Guitarra' }, { pid: 's', role: 'Soprano' }, { pid: 'p', role: 'Proyección' }] };
test('propone voces adelante e instrumentos atrás, sin quien no se conecta', () => {
  const r = desdeEquipo(l, () => ({}));
  assert.deepEqual(r.map((x) => [x.pid, x.canal, x.lugar]), [['s', '1', 'dc'], ['g', '2', 'ac']]);
});
test('ordena por número de canal y avisa los repetidos', () => {
  const x = [{ canal: '10' }, { canal: '2' }, { canal: '' }, { canal: '2' }];
  assert.deepEqual(porCanal(x).map((y) => y.canal), ['2', '2', '10', '']);
  assert.deepEqual(repetidos(x), ['2']);
});
test('el anterior es el último que la tenía', () => {
  const s = [{ id: 'b', date: '2027-01-03', sonido: [{}] }, { id: 'c', date: '2026-12-27', sonido: [{}] }, { id: 'd', date: '2027-01-17', sonido: [{}] }];
  assert.equal(anterior(s, l).id, 'b');
});
test('entre dos teléfonos gana la distribución que se cambió al último', () => {
  const base = { id: 'a', items: [], team: [] };
  const r = combinar('setlist', { ...base, sonido: [{ canal: '1' }], sonidoAt: 1 }, { ...base, sonido: [{ canal: '9' }], sonidoAt: 2 });
  assert.equal(r.sonido[0].canal, '9'); assert.equal(r.sonidoAt, 2);
  assert.match(texto({ name: 'C', sonido: [{ canal: '1', que: 'Micrófono y cable', lugar: 'dc' }] }, () => 'Ana'), /Canal 1: Ana · Micrófono y cable · adelante al centro/);
});

test('quien avisó que no va no recibe canal, y se señala si ya lo tenía', () => {
  const l = { date: '2027-01-03', team: [{ pid: 'a', role: 'Soprano', status: 'yes' }, { pid: 'b', role: 'Guitarra', status: 'no' }] };
  const persona = (id) => ({ id, disp: id === 'c' ? { '2027-01-03': 'no' } : {} });
  assert.deepEqual(desdeEquipo(l, persona).map((x) => x.pid), ['a']);
  assert.deepEqual(noVan({ ...l, sonido: [{ pid: 'a' }, { pid: 'b' }, { pid: 'c' }] }, persona), ['b', 'c']);
});

test('el enlace compartido no lleva la distribución, y el respaldo completo sí', async () => {
  const { Store, MemoryAdapter } = await import('../js/store.js');
  const s = new Store(new MemoryAdapter()); await s.ready;
  const l = s.newSetlist({ name: 'Culto' }); l.sonido = [{ id: '1', pid: 'a', canal: '1' }]; l.sonidoAt = 5; s.saveSetlist(l);
  assert.equal(JSON.parse(JSON.stringify(s.exportSetlist(l.id))).setlists[0].sonido, undefined);
  const otro = new Store(new MemoryAdapter()); await otro.ready;
  otro.importBundle(JSON.parse(JSON.stringify(s.exportAll())));
  assert.equal(otro.setlist(l.id).sonido.length, 1);
});
