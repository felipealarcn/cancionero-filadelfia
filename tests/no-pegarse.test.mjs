// Lo que podía dejar la app pegada: red que no responde, base que repite lo mismo, pantallas con error y datos dañados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter, LocalStorageAdapter, blankSong } from '../js/store.js';
import { startSync, syncOnce } from '../js/sync.js';
import { conLimite, remoto } from '../js/nube.js';

const espera = (ms) => new Promise((f) => setTimeout(f, ms));
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };
const callado = async (fn) => { const { warn, error } = console; console.warn = console.error = () => {}; try { return await fn(); } finally { Object.assign(console, { warn, error }); } };

test('una operación que nunca responde se corta', async () => {
  let vencio = false;
  await assert.rejects(conLimite(new Promise(() => {}), 20, () => { vencio = true; }));
  assert.ok(vencio);
  assert.equal(await conLimite(Promise.resolve(7), 20), 7);
});

test('la consulta se corta aunque el teléfono no tenga AbortSignal.timeout', async (t) => {
  const f = globalThis.fetch, st = globalThis.setTimeout, at = AbortSignal.timeout; let abortada = false;
  t.after(() => { globalThis.fetch = f; globalThis.setTimeout = st; AbortSignal.timeout = at; });
  AbortSignal.timeout = undefined;
  globalThis.setTimeout = (fn, ms) => st(fn, ms / 1000);
  globalThis.fetch = (_, o) => new Promise(() => { o.signal.addEventListener('abort', () => { abortada = true; }); });
  await assert.rejects(remoto({ url: 'http://x', key: 'k' }).leer(0));
  assert.ok(abortada);
});

test('si la base repite la misma página, no se queda pidiéndola', async () => {
  const s = new Store(new MemoryAdapter()); await s.ready; let n = 0;
  const pagina = Array.from({ length: 500 }, (_, i) => ({ tipo: 'nada', id: `${i}`, seq: 1, updated_at: 1, data: null }));
  await syncOnce(s, { leer: async () => { if (++n > 5) throw new Error('bucle'); return pagina; }, subir: async () => {} });
  assert.equal(n, 2);
});

test('un error en una pantalla no detiene la sincronización ni el guardado', () => callado(async () => {
  const s = new Store(new MemoryAdapter()); await s.ready; let subidas = 0;
  s.on(() => { throw new Error('pantalla rota'); });
  const y = startSync(s, { leer: async () => [], subir: async () => { subidas++; } });
  y.on(() => { throw new Error('otra'); });
  s.saveSong(blankSong({ title: 'Una' })); await y.now();
  assert.equal(y.status.state, 'ok'); assert.equal(subidas, 1); y.stop();
}));

test('«ahora» espera la pasada que ya iba y trae lo último', async () => {
  const s = new Store(new MemoryAdapter()); await s.ready; let vez = 0, filas = [];
  const y = startSync(s, { leer: async () => { vez++; const r = filas; await espera(30); return r; }, subir: async () => {} });
  await espera(10); assert.equal(vez, 1);
  filas = [{ tipo: 'person', id: 'p', seq: 1, updated_at: 5, data: { name: 'Ana', roles: [] } }];
  await y.now(); assert.equal(s.person('p')?.name, 'Ana'); y.stop();
});

test('tras un corte, reintenta solo', (t) => callado(async () => {
  const st = globalThis.setTimeout; t.after(() => { globalThis.setTimeout = st; });
  globalThis.setTimeout = (fn, ms) => st(fn, ms / 200);
  const s = new Store(new MemoryAdapter()); await s.ready; let n = 0;
  const y = startSync(s, { leer: async () => { if (++n < 3) throw new Error('sin señal'); return []; }, subir: async () => {} });
  await new Promise((f) => st(f, 250));
  assert.equal(n, 3); assert.equal(y.status.state, 'ok'); y.stop();
}));

const guardado = (inicial) => { const m = new Map(Object.entries(inicial)); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; return m; };
test('si lo guardado no se puede leer, abre igual y deja una copia aparte', async () => {
  const m = guardado({ x: '{"songs":[{"id"' }), s = new Store(new LocalStorageAdapter('x')); await s.ready;
  assert.deepEqual(s.songs(), []); assert.equal(m.get('x.danado'), '{"songs":[{"id"');
});
test('una canción dañada en el teléfono no bota las demás y se vuelve a bajar', async () => {
  const buena = blankSong({ title: 'Buena' });
  guardado({ x: JSON.stringify({ songs: [buena, null, { id: 'mala', title: 'Mala' }], setlists: [{ id: 'l' }], people: [null], settings: { yo: 'p' }, sync: { cursor: 90, sent: {}, v: 3 } }) });
  const s = new Store(new LocalStorageAdapter('x')); await s.ready;
  assert.deepEqual(s.songs().map((x) => x.title), ['Buena']); assert.deepEqual(s.setlists(), []);
  assert.equal(s.cursor(), 0); assert.equal(s.settings().yo, 'p');
});
test('lo que está bien no se toca', async () => {
  const a = blankSong({ title: 'A' }); guardado({ x: JSON.stringify({ songs: [a], setlists: [], scores: [], people: [], settings: {}, deleted: {}, sync: { cursor: 90, sent: {}, v: 3 } }) });
  const s = new Store(new LocalStorageAdapter('x')); await s.ready; assert.equal(s.cursor(), 90); assert.deepEqual(s.songs(), [a]);
});
