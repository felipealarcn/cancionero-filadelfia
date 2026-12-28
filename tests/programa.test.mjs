import test from 'node:test';
import assert from 'node:assert/strict';
import { habitual, orden, mover, copiarDe, anterior, mios, texto, momentos } from '../js/programa.js';
import { Store, MemoryAdapter } from '../js/store.js';

const ver = (l) => orden(l).map((x) => x.it?.id || x.m.que);
const culto = () => ({ name: 'Culto', items: [{ id: 'c1' }, { id: 'c2' }], programa: habitual() });

test('el orden habitual pone las canciones entre la oración y la lectura, también las que se agregan después', () => {
  const l = culto();
  assert.deepEqual(ver(l), ['Bienvenida', 'Oración', 'c1', 'c2', 'Lectura bíblica', 'Ofrenda', 'Prédica', 'Anuncios']);
  l.items.push({ id: 'c3' });
  assert.deepEqual(ver(l).slice(2, 6), ['c1', 'c2', 'c3', 'Lectura bíblica']);
});

test('mover un momento entre canciones no cambia el orden de las canciones', () => {
  const l = culto(), de = (q) => l.programa.find((m) => m.que === q).id;
  l.programa = mover(l, de('Lectura bíblica'), -1);
  assert.deepEqual(ver(l).slice(2, 5), ['c1', 'Lectura bíblica', 'c2']);
  l.programa = mover(l, de('Lectura bíblica'), -1);
  l.programa = mover(l, de('Lectura bíblica'), -1);
  assert.deepEqual(ver(l).slice(0, 4), ['Bienvenida', 'Lectura bíblica', 'Oración', 'c1']);
  for (let i = 0; i < 20; i++) l.programa = mover(l, de('Lectura bíblica'), 1);
  assert.equal(ver(l).at(-1), 'Lectura bíblica');
  assert.deepEqual(ver(l).filter((x) => x.startsWith('c')), ['c1', 'c2']);
});

test('sin canciones todavía, mover intercambia y al agregarlas quedan en su sitio', () => {
  const l = { items: [], programa: habitual() }, id = l.programa[2].id;
  l.programa = mover(l, id, -1);
  assert.deepEqual(ver(l).slice(0, 3), ['Bienvenida', 'Lectura bíblica', 'Oración']);
  l.items = [{ id: 'c1' }];
  assert.deepEqual(ver(l).slice(0, 4), ['Bienvenida', 'Lectura bíblica', 'c1', 'Oración']);
});

test('copiar el de otro domingo trae el orden, sin las personas; datos raros no rompen', () => {
  const a = { id: 'a', date: '2027-01-03', programa: habitual() }; a.programa[0].pid = 'ana'; a.programa[0].detalle = 'x';
  assert.equal(anterior([a], { id: 'b', date: '2027-01-10' }), a);
  const c = copiarDe(a);
  assert.deepEqual([c.length, c[0].pid, c[0].detalle, c[0].id === a.programa[0].id], [6, '', '', false]);
  assert.equal(mios(a, 'ana').length, 1);
  for (const programa of [undefined, null, 'x', 5, [null, {}]]) { assert.deepEqual(momentos({ programa }), []); assert.deepEqual(ver({ programa, items: [{ id: 'c1' }] }), ['c1']); }
  assert.match(texto({ ...culto(), items: [{ id: 'c1' }] }, () => '', () => 'Santo'), /3\. ♪ Santo/);
});

test('el programa viaja entre teléfonos y no sale en el enlace compartido', async () => {
  const a = new Store(new MemoryAdapter()), b = new Store(new MemoryAdapter()); await a.ready; await b.ready;
  const filas = []; let seq = 0;
  const subir = (s) => { const p = s.pending(); for (const x of p) { const i = filas.findIndex((f) => f.id === x.id && f.tipo === x.tipo); if (i >= 0) { if (x.updated_at <= filas[i].updated_at) continue; filas.splice(i, 1); } filas.push({ ...JSON.parse(JSON.stringify(x)), seq: ++seq }); } s.markSent(p); };
  const bajar = (s) => s.applyRemote(JSON.parse(JSON.stringify(filas.filter((f) => f.seq > s.cursor()))));
  const l = a.newSetlist({ id: 'z', name: 'Culto' }); subir(a); bajar(b);
  l.programa = habitual(); l.programaAt = 10; a.saveSetlist(l);
  const m = b.setlist('z'); m.name = 'Culto de la mañana'; b.saveSetlist(m);
  subir(a); bajar(b); subir(b); bajar(a); subir(a); bajar(b);
  for (const s of [a, b]) assert.equal(s.setlist('z').programa.length, 6);
  assert.equal(a.exportSetlist('z').setlists[0].programa, undefined);
});

test('se señala a quien tiene algo asignado y no va', async () => {
  const { noVan } = await import('../js/programa.js');
  const l = { date: '2027-01-03', team: [{ pid: 'b', status: 'no' }], programa: [{ id: '1', pid: 'a' }, { id: '2', pid: 'b' }, { id: '3', pid: 'c' }] };
  assert.deepEqual(noVan(l, (id) => ({ disp: id === 'c' ? { '2027-01-03': 'no' } : {} })), ['b', 'c']);
});

test('la última vez que cada uno hizo un momento, sin contar lo que viene', async () => {
  const { ultimaVez } = await import('../js/programa.js');
  const s = (date, pid, que = 'Oración') => ({ date, programa: [{ id: date, que, pid }] });
  assert.deepEqual([...ultimaVez([s('2027-01-10', 'a'), s('2027-01-03', 'a'), s('2027-01-24', 'b'), s('2027-01-03', 'c', 'Ofrenda')], 'Oración', '2027-01-17')], [['a', '2027-01-10']]);
});
