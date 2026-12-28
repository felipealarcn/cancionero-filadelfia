import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, blankSong } from '../js/store.js';
import { syncOnce } from '../js/sync.js';
import { agregarAudio, audiosDe } from '../js/audios.js';

// Base falsa como la real: una ficha de persona sin «disp» conserva la que había.
function base() {
  const rows = new Map(); let seq = 0;
  return {
    leer: async (desde) => structuredClone([...rows.values()].filter((r) => r.seq > desde).sort((a, b) => a.seq - b.seq)),
    subir: async (items) => { for (const it of items) { const k = `${it.tipo}:${it.id}`, y = rows.get(k); if (y && it.updated_at <= y.updated_at) continue;
      const data = structuredClone(it.data); if (it.tipo === 'person' && !data.disp && y?.data.disp) data.disp = y.data.disp; rows.set(k, { ...structuredClone(it), data, seq: ++seq }); } },
  };
}
const tel = async () => { const s = new Store(new MemoryAdapter()); await s.ready; return s; };

test('sonido, guías de voz, tildes dejadas y disponibilidad: dos teléfonos quedan iguales', async () => {
  const api = base(), a = await tel(), b = await tel();
  const vueltas = async () => { for (let i = 0; i < 4; i++) { await syncOnce(a, api); await syncOnce(b, api); } };
  const song = a.saveSong(blankSong({ title: 'Santo' }));
  const l = a.newSetlist({ name: 'Culto', date: '2027-01-03' });
  const p = a.savePerson({ name: 'Ana', roles: [] });
  await vueltas();

  const sa = a.song(song.id), sb = b.song(song.id);
  agregarAudio(sa, { parte: 'soprano', path: 'a.m4a' }); a.saveSong(sa);
  agregarAudio(sb, { parte: 'tenor', path: 'b.m4a' }); sb.tildesNo = ['x>y']; b.saveSong(sb);
  const la = a.setlist(l.id); la.sonido = [{ id: '1', canal: '1' }]; la.sonidoAt = Date.now(); a.saveSetlist(la);
  const lb = b.setlist(l.id); lb.notes = 'llegar antes'; b.saveSetlist(lb);
  const pb = b.person(p.id); pb.disp = { '2027-01-03': 'si' }; b.savePerson(pb);
  await vueltas();

  for (const s of [a, b]) {
    assert.equal(audiosDe(s.song(song.id)).length, 2, 'los dos audios');
    assert.deepEqual(s.song(song.id).tildesNo, ['x>y']);
    assert.equal(s.setlist(l.id).sonido?.length, 1, 'la distribución');
    assert.deepEqual(s.person(p.id).disp, { '2027-01-03': 'si' });
  }
  assert.equal(a.pending().length + b.pending().length, 0, 'nada se queda reenviando');
});

test('borrar y editar en el mismo instante: todos quedan con lo que guardó la base', async () => {
  const { Store, MemoryAdapter } = await import('../js/store.js');
  const a = new Store(new MemoryAdapter()); await a.ready;
  const l = a.newSetlist({ id: 'z', name: 'Otro' }); a.markSent(a.pending());
  const t = l.updatedAt + 1;
  a.removeSetlist('z'); a.db.deleted['setlist:z'] = t;
  a.applyRemote([{ tipo: 'setlist', id: 'z', seq: 1, updated_at: t, deleted: false, data: { ...JSON.parse(JSON.stringify(l)), name: 'Editado', updatedAt: t } }]);
  assert.equal(a.setlist('z')?.name, 'Editado');
  assert.equal(a.db.deleted['setlist:z'], undefined);
});
