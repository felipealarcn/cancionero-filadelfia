import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter } from '../js/store.js';
// La respuesta de la nube llega con lo que había al subir, mientras se sigue escribiendo.
const eco = (st) => st.pending().map((p, i) => ({ ...p, seq: i + 1 }));
test('lo que se escribe mientras responde la nube no se pierde (servicio y canción)', () => {
  const st = new Store(new MemoryAdapter());
  const l = st.newSetlist({ name: 'Culto dominical' }), s = st.saveSong({ ...st.songs()[0], id: 'nueva', title: 'Santo', updatedAt: 0 });
  const filas = eco(st).filter((f) => [l.id, 'nueva'].includes(f.id));
  assert.equal(filas.length, 2);
  st.markSent(filas);
  l.name = 'Vigilia'; st.tocar(l);
  s.title = 'Santo, santo'; st.tocar(s);
  st.applyRemote(filas);
  assert.equal(st.setlist(l.id).name, 'Vigilia');
  assert.equal(st.song('nueva').title, 'Santo, santo');
  assert.deepEqual(st.pending().filter((p) => [l.id, 'nueva'].includes(p.id)).map((p) => p.data.name || p.data.title).sort(), ['Santo, santo', 'Vigilia']); // y sube
});
