import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';

test('una canción nueva sin escribir no se sube y se descarta al volver', () => {
  const s = new Store(new MemoryAdapter());
  const vacia = s.saveSong(blankSong()), abierta = s.saveSong(blankSong()), buena = s.saveSong(blankSong({ title: 'Prueba' }));
  const soloLetra = s.saveSong(blankSong({ sections: [{ id: 'a', name: 'Verso', text: 'hola' }] }));
  assert.deepEqual(s.pending().map((x) => x.id).sort(), [buena.id, soloLetra.id].sort());
  s.quitarEnBlanco(abierta.id);
  assert.equal(s.song(vacia.id), null);
  assert.ok(s.song(abierta.id) && s.song(buena.id) && s.song(soloLetra.id));
});
test('si ya se había subido, vaciarla sí se comparte y no se descarta', () => {
  const s = new Store(new MemoryAdapter());
  const c = s.saveSong(blankSong({ title: 'Prueba' })); s.markSent(s.pending());
  c.title = ''; s.saveSong(c);
  assert.equal(s.pending().length, 1);
  s.quitarEnBlanco(); assert.ok(s.song(c.id));
});
