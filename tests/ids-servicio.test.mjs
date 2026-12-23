import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong, quitarItems } from '../js/store.js';
const nuevo = async (db) => { const s = new Store(new MemoryAdapter(db)); await s.ready; return s; };
const datos = () => ({ name: 'Navidad', date: '2026-12-25', items: [{ songId: 'a', key: 'G' }, { songId: 'b', key: 'D' }, { songId: 'a', key: 'C' }] });
const fila = (data, t = 5, seq = 1) => ({ tipo: 'setlist', id: 'nav', seq, updated_at: t, deleted: false, data });
test('canciones sin id: todos los teléfonos calculan el mismo, sin subir nada', async () => {
  const a = await nuevo(), b = await nuevo();
  a.applyRemote([fila(datos())]); b.applyRemote([fila(datos())]);
  const ids = a.setlist('nav').items.map((x) => x.id);
  assert.deepEqual(ids, ['c-a', 'c-b', 'c-a-2']);
  assert.deepEqual(b.setlist('nav').items.map((x) => x.id), ids);
  assert.equal(a.pending().length, 0);
});
test('un teléfono que ya lo tenía guardado sin id también queda bien, y olvida la cejilla compartida', async () => {
  const s = await nuevo({ songs: [], setlists: [{ id: 'nav', updatedAt: 5, ...datos() }], settings: { cejillas: { undefined: 3, otra: 1 } }, sync: { cursor: 1, sent: { 'setlist:nav': 5 }, v: 2 } });
  assert.deepEqual(s.setlist('nav').items.map((x) => x.id), ['c-a', 'c-b', 'c-a-2']);
  assert.deepEqual(s.settings().cejillas, { otra: 1 });
  assert.equal(s.pending().length, 0);
});
test('quitar una no se lleva las demás al juntar con otro teléfono', async () => {
  const a = await nuevo(), b = await nuevo();
  a.applyRemote([fila(datos())]); b.applyRemote([fila(datos())]);
  const l = a.setlist('nav'); quitarItems(l, (x) => x.songId === 'b'); a.saveSetlist(l);
  const [p] = a.pending(); const m = b.setlist('nav'); m.name = 'Otro'; b.saveSetlist(m);
  b.applyRemote([{ ...p, seq: 2 }]);
  assert.deepEqual(b.setlist('nav').items.map((x) => x.id), ['c-a', 'c-a-2']);
});
test('restaurar un respaldo con canciones sin id conserva la lista', async () => {
  const s = await nuevo();
  s.importBundle({ kind: 'cancionero', songs: [blankSong({ id: 'a', title: 'A' })], setlists: [{ id: 'nav', ...datos() }] });
  assert.equal(s.setlist('nav').items.length, 3);
});
