import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, MemoryAdapter } from '../js/store.js';

test('el respaldo lleva músicos y notas personales, sin pisar las que ya hay', () => {
  const a = new Store(new MemoryAdapter()), b = new Store(new MemoryAdapter());
  a.savePerson({ id: 'p1', name: 'Ana de prueba', role: 'Voz' });
  a.setSetting('misNotas', { c1: 'entro en el coro', c2: 'suave' });
  b.setSetting('misNotas', { c2: 'mía' });
  assert.equal(b.importBundle(JSON.parse(JSON.stringify(a.exportAll()))).notas, 1);
  assert.equal(b.person('p1').name, 'Ana de prueba');
  assert.deepEqual(b.settings().misNotas, { c1: 'entro en el coro', c2: 'mía' });
});
test('un respaldo antiguo, sin notas, se importa igual', () => {
  const b = new Store(new MemoryAdapter());
  b.importBundle({ kind: 'cancionero', songs: [], setlists: [], people: [] });
  assert.equal(b.settings().misNotas, undefined);
});
