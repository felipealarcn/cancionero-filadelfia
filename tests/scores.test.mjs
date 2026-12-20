import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';

const nuevo = async (db) => { const s = new Store(new MemoryAdapter(db)); await s.ready; return s; };
const fila = (data, seq = 1) => ({ tipo: 'score', id: data.id, data, updated_at: 10, deleted: false, seq });

test('una partitura viaja a la base y llega a otro teléfono', async () => {
  const a = await nuevo(), b = await nuevo();
  a.saveScore({ id: 'p1', title: 'Noche de Paz', instrument: 'Violín', songId: '', path: 'p1-abc.pdf' });
  const [p] = a.pending();
  assert.equal(p.tipo, 'score');
  b.applyRemote([{ ...p, seq: 1 }]);
  assert.equal(b.score('p1').path, 'p1-abc.pdf');
});

test('se rechaza una ruta que se sale de la carpeta', async () => {
  const s = await nuevo();
  s.applyRemote([fila({ id: 'x', title: 'x', path: '../otro.pdf' })]);
  assert.equal(s.scores().length, 0);
});

test('borrar la canción deja la partitura sin vínculo', async () => {
  const s = await nuevo();
  const song = s.saveSong(blankSong({ title: 'Noche de Paz' }));
  s.saveScore({ id: 'p1', title: 'x', instrument: 'Violín', songId: song.id, path: 'p1.pdf' });
  s.removeSong(song.id);
  assert.equal(s.score('p1').songId, '');
});

test('los datos de la versión anterior vuelven a bajar todo una vez', async () => {
  const s = await nuevo({ songs: [], sync: { cursor: 55, sent: {} } });
  assert.equal(s.cursor(), 0);
  assert.deepEqual(s.scores(), []);
});
