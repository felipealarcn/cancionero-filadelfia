import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter } from '../js/store.js';
test('descartar un servicio: sin rastro si no subió; borrado para todos si ya subió', () => {
  const st = new Store(new MemoryAdapter());
  const a = st.newSetlist({ name: 'A' }), b = st.newSetlist({ name: 'B' });
  st.db.sync.sent[`setlist:${b.id}`] = 1;
  st.descartarSetlist(a.id); st.descartarSetlist(b.id);
  assert.equal(st.setlist(a.id), null); assert.equal(st.setlist(b.id), null);
  assert.equal(`setlist:${a.id}` in st.db.deleted, false);
  assert.equal(`setlist:${b.id}` in st.db.deleted, true);
});
