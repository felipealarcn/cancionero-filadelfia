// El respaldo no pierde quién canta, el historial ni las marcas de ensayo al volver a importarlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';

test('exportar e importar en un teléfono limpio conserva la memoria', async () => {
  const a = new Store(new MemoryAdapter()), b = new Store(new MemoryAdapter()); await a.ready; await b.ready;
  const p = a.savePerson({ name: 'Ana Rojas', roles: ['Soprano'] });
  const s = a.saveSong(blankSong({ title: 'Una', sections: [{ id: 'v', name: 'Verso', text: '[G]hola' }] }));
  a.anotar(s, 'creada', 'agregó la canción'); a.saveSong(s);
  const l = a.newSetlist({ name: 'Culto', date: '2027-01-03', items: [{ id: 'i1', songId: s.id, key: 'D', lead: p.id, note: 'suave' }] });
  a.ponerTurno(l, p.id, { status: 'yes', role: 'Soprano', listo: ['i1'] });
  a.anotar(l, 'creado', 'creó el servicio'); a.saveSetlist(l);
  b.importBundle(JSON.parse(JSON.stringify(a.exportAll())), 'merge');
  const m = b.setlist(l.id), t = b.turno(m, p.id);
  assert.equal(m.items[0].lead, p.id);
  assert.equal(m.items[0].note, 'suave');
  assert.equal(t.status, 'yes'); assert.deepEqual(t.listo, ['i1']);
  assert.equal(m.log.length, a.setlist(l.id).log.length);
  assert.equal(b.song(s.id).log.length, 1);
  assert.equal(b.person(p.id).name, 'Ana Rojas');
});
