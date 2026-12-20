import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
import { syncOnce } from '../js/sync.js';

// Base falsa con las mismas reglas que la real: gana el updated_at mayor y cada cambio toma un seq nuevo.
function fakeApi() {
  const rows = new Map();
  let seq = 0;
  return {
    rows,
    leer: async (desde) => structuredClone([...rows.values()].filter((r) => r.seq > desde).sort((a, b) => a.seq - b.seq)),
    subir: async (items) => {
      for (const it of items) {
        const k = `${it.tipo}:${it.id}`;
        if (rows.has(k) && it.updated_at <= rows.get(k).updated_at) continue;
        rows.set(k, structuredClone({ ...it, seq: ++seq }));
      }
    },
  };
}
const phone = async () => { const s = new Store(new MemoryAdapter()); await s.ready; return s; };

test('lo creado en un teléfono llega al otro, sin músicos ni ejemplos', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'Una' }));
  a.saveSong(blankSong({ title: 'Demo', tags: ['ejemplo'] }));
  a.savePerson({ name: 'Ana', phone: '123' });
  a.newSetlist({ name: 'Culto', items: [{ songId: song.id }], team: [{ pid: 'x' }] });
  await syncOnce(a, api);
  await syncOnce(b, api);
  assert.deepEqual(b.songs().map((s) => s.title), ['Una']);
  assert.deepEqual(b.setlists()[0].team, []);
  assert.equal(b.people().length, 0);
  assert.ok(!JSON.stringify([...api.rows.values()]).includes('123'));
  assert.equal(a.pending().length, 0);
  assert.equal(b.pending().length, 0);
});

test('editar gana aunque el otro reloj vaya adelantado, y conserva el equipo local', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const l = a.newSetlist({ name: 'Culto', updatedAt: Date.now() + 60000 });
  await syncOnce(a, api);
  await syncOnce(b, api);
  b.setlist(l.id).team = [{ pid: 'p1' }];
  b.saveSetlist({ ...b.setlist(l.id), name: 'Culto 2' });
  await syncOnce(b, api);
  await syncOnce(a, api);
  assert.equal(a.setlist(l.id).name, 'Culto 2');
  assert.equal(b.setlist(l.id).team.length, 1);
});

test('borrar se propaga y no revive; importar un respaldo lo recupera', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'Una' }));
  const backup = structuredClone(a.exportAll());
  await syncOnce(a, api);
  await syncOnce(b, api);
  b.removeSong(song.id);
  await syncOnce(b, api);
  await syncOnce(a, api);
  assert.equal(a.songs().length, 0);
  await syncOnce(b, api);
  assert.equal(b.songs().length, 0);
  a.importBundle(backup);
  await syncOnce(a, api);
  await syncOnce(b, api);
  assert.deepEqual(b.songs().map((s) => s.title), ['Una']);
});

test('sin bajar (editando) la versión vieja no pisa a la nueva y luego se pone al día', async () => {
  const api = fakeApi(), a = await phone(), b = await phone();
  const song = a.saveSong(blankSong({ title: 'v1' }));
  await syncOnce(a, api);
  await syncOnce(b, api);
  a.saveSong({ ...a.song(song.id), title: 'vieja', updatedAt: a.song(song.id).updatedAt });
  b.saveSong({ ...b.song(song.id), title: 'nueva', updatedAt: Date.now() + 5000 });
  await syncOnce(b, api);
  await syncOnce(a, api, { pull: false });
  await syncOnce(a, api);
  assert.equal(a.song(song.id).title, 'nueva');
});

test('vaciar un teléfono no borra la base', async () => {
  const api = fakeApi(), a = await phone();
  a.saveSong(blankSong({ title: 'Una' }));
  await syncOnce(a, api);
  a.clearAll();
  await syncOnce(a, api);
  assert.equal(a.songs().length, 1);
});
