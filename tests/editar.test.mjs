import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong, agregarPegado, moverSeccion, duplicarSeccion } from '../js/store.js';
import { importPlainText } from '../js/chordpro.js';
const sec = (id) => ({ id, name: id, text: `letra ${id}` });
const tres = () => blankSong({ title: 'X', sections: [sec('a'), sec('b'), sec('c')] });
const orden = (s, i = 0) => s.arrangements[i].order.map((o) => o.s).join('');
test('pegar en una canción con título toma el tono de lo pegado', () => {
  const s = blankSong({ title: 'Ya tiene título' });
  agregarPegado(s, importPlainText('Verso\nD      A\nHola   mundo'));
  assert.equal(s.key, 'D'); assert.equal(s.arrangements[0].key, 'D'); assert.equal(s.arrangements[0].order.length, 1);
});
test('si ya tenía acordes, o lo pegado no trae, el tono no cambia', () => {
  const s = blankSong({ title: 'X', key: 'E', sections: [{ id: 'a', name: 'V', text: '[E]hola' }] });
  agregarPegado(s, importPlainText('Coro\nD      A\nHola   mundo')); assert.equal(s.key, 'E');
  const t = blankSong({ title: 'Y', key: 'F' }); agregarPegado(t, importPlainText('Coro\nHola mundo')); assert.equal(t.key, 'F');
});
test('mover una parte mueve el orden solo si era el natural', () => {
  const s = tres(); s.arrangements.push({ id: 'z', name: 'Otra', order: ['a', 'b', 'a'].map((x) => ({ s: x, note: '' })) });
  assert.equal(moverSeccion(s, 0, 1), true);
  assert.equal(orden(s), 'bac'); assert.equal(orden(s, 1), 'aba');
  assert.equal(moverSeccion(s, 0, -1), false); assert.equal(orden(s), 'bac');
});
test('la parte duplicada se canta después de la original', () => {
  const s = tres(), c = duplicarSeccion(s, 1);
  assert.deepEqual(s.arrangements[0].order.map((o) => o.s), ['a', 'b', c.id, 'c']);
});
test('descartar lo que nunca se subió no avisa a la base', async () => {
  const st = new Store(new MemoryAdapter()); await st.ready;
  const a = st.saveSong(blankSong()), b = st.saveSong(blankSong({ title: 'B' })); st.markSent([{ tipo: 'song', id: b.id, updated_at: b.updatedAt }]);
  st.descartar(a.id); assert.equal(st.pending().length, 0);
  st.descartar(b.id); assert.equal(st.pending()[0].deleted, true);
});
