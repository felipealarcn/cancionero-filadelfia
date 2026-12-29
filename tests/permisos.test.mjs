// Quién puede eliminar, y deshacer una ficha eliminada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPermisos } from '../js/permisos.js';
import { Store, MemoryAdapter } from '../js/store.js';
const caja = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const cuenta = (m, admin = false, correo = 'a@x') => ({ sesion: () => (correo ? { correo } : null), mia: async () => m, soyAdmin: async () => admin });

test('manda el líder, el de área y el administrador; los demás no', async () => {
  for (const [m, admin, si] of [[{ aprobada: true }, false, false], [{ aprobada: true, lider: true }, false, true], [{ aprobada: true, area: 'voces' }, false, true], [{ aprobada: true }, true, true], [{ aprobada: false, area: 'voces' }, false, false]]) {
    const p = crearPermisos({ cuenta: cuenta(m, admin), guardado: caja() });
    assert.equal(p.manda(), false); await p.preguntar(); assert.equal(p.manda(), si);
  }
});
test('se recuerda sin señal, pero no pasa a otra cuenta', async () => {
  const g = caja(); await crearPermisos({ cuenta: cuenta({ aprobada: true, lider: true }), guardado: g }).preguntar();
  assert.equal(crearPermisos({ cuenta: cuenta(null), guardado: g }).manda(), true);
  assert.equal(crearPermisos({ cuenta: cuenta(null, false, 'otro@x'), guardado: g }).manda(), false);
  assert.equal(crearPermisos({ cuenta: null, guardado: g }).manda(), true);
});
const nuevo = () => new Store(new MemoryAdapter({ v: 1, songs: [], setlists: [], scores: [], people: [], settings: {}, deleted: {}, sync: { cursor: 0, sent: {}, v: 3 } }));
test('deshacer una ficha eliminada la devuelve con sus turnos, también en otro teléfono', async () => {
  const a = nuevo(), b = nuevo(), filas = new Map(); let seq = 0; await a.ready; await b.ready;
  const sinc = () => { for (const s of [a, b, a, b]) { s.applyRemote([...filas.values()].filter((f) => f.seq > s.cursor()).sort((x, y) => x.seq - y.seq)); const p = s.pending(); p.forEach((f) => { const o = filas.get(f.tipo + f.id); if (!o || f.updated_at > o.updated_at) filas.set(f.tipo + f.id, { ...structuredClone(f), seq: ++seq }); }); s.markSent(p); } };
  a.savePerson({ id: 'p', name: 'Ana', roles: ['Bajo'], disp: { '2027-01-03': 'si' } });
  const l = a.newSetlist({ id: 'l', date: '2027-01-03' }); a.ponerTurno(l, 'p', { role: 'Bajo', status: 'yes' }); sinc();
  const volver = a.borrarConVuelta('person', 'p'); sinc();
  assert.equal(b.person('p'), null); assert.equal(b.turno(b.setlist('l'), 'p'), null);
  volver(); volver(); sinc();
  for (const s of [a, b]) { assert.equal(s.person('p').disp['2027-01-03'], 'si'); assert.equal(s.turno(s.setlist('l'), 'p').status, 'yes'); assert.equal(s.setlist('l').team.length, 1); assert.equal(s.pending().length, 0); }
});
