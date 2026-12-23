import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
const nuevo = () => new Store(new MemoryAdapter({ v: 1, songs: [], setlists: [], scores: [], people: [], settings: {}, deleted: {}, sync: { cursor: 0, sent: {}, v: 2 } }));
test('deshacer el borrado devuelve la canción a su lugar en los servicios, también en otro teléfono', () => {
  const a = nuevo(), b = nuevo(), filas = new Map(); let seq = 0;
  const sinc = () => { for (const s of [a, b, a, b]) { s.applyRemote([...filas.values()].filter((f) => f.seq > s.cursor()).sort((x, y) => x.seq - y.seq)); const p = s.pending(); p.forEach((f) => { const o = filas.get(f.tipo + f.id); if (!o || f.updated_at > o.updated_at) filas.set(f.tipo + f.id, { ...structuredClone(f), seq: ++seq }); }); s.markSent(p); } };
  ['x', 'y', 'z'].forEach((id) => a.saveSong(blankSong({ id, title: id })));
  a.newSetlist({ id: 'l', name: 'Culto', items: ['x', 'y', 'z'].map((songId) => ({ id: `i${songId}`, songId, key: songId === 'y' ? 'D' : '' })) });
  a.saveScore({ id: 'p', title: 'P', instrument: 'Piano', songId: 'y', path: 'p.pdf' });
  a.setSetting('cejillas', { iy: 3 });
  sinc();
  const volver = a.borrarConVuelta('song', 'y'); sinc();
  assert.equal(b.song('y'), null); assert.equal(b.setlist('l').items.length, 2);
  volver(); volver(); sinc();
  for (const s of [a, b]) {
    assert.equal(s.song('y').title, 'y');
    assert.deepEqual(s.setlist('l').items.map((i) => i.songId + i.key), ['x', 'yD', 'z']);
    assert.equal(s.score('p').songId, 'y'); assert.equal(s.pending().length, 0);
  }
  assert.equal(a.settings().cejillas[a.setlist('l').items[1].id], 3);
  for (const [t, id] of [['setlist', 'l'], ['score', 'p']]) { const v = a.borrarConVuelta(t, id); sinc(); assert.equal(b[t](id), null); v(); sinc(); assert.ok(b[t](id)); }
  assert.equal(b.setlist('l').items.length, 3);
});
