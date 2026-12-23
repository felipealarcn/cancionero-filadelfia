import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
const fila = (tipo, data, seq, extra = {}) => ({ tipo, id: `x${seq}`, seq, updated_at: 5, deleted: false, data, ...extra });
test('lo dañado que llega de la base se ignora y lo bueno entra', () => {
  const s = new Store(new MemoryAdapter()), buena = blankSong({ title: 'Buena', sections: [{ id: 'a', name: 'V', text: 't' }] });
  s.applyRemote([
    fila('song', { ...buena, sections: [null] }, 1), fila('song', { ...buena, sections: [{ id: 'a', name: 'V' }] }, 2), fila('song', { ...buena, arrangements: [] }, 3),
    fila('song', { ...buena, arrangements: [{ id: 'z' }] }, 4), fila('song', { ...buena, tags: 'hola' }, 5), fila('setlist', { date: 7, items: [] }, 6), fila('setlist', { date: '2026-12-27', items: [null] }, 7),
    fila('song', buena, 8), fila('setlist', { name: 'Culto', date: '', items: [] }, 9)]);
  assert.deepEqual(s.songs().map((x) => x.id), ['x8']);
  assert.deepEqual(s.setlists().map((x) => x.id), ['x9']);
  assert.equal(s.cursor(), 9);
});
