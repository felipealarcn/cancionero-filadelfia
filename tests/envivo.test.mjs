import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EnVivo } from '../js/envivo.js';

// Sala falsa: entrega a todos menos al que envía, como el servidor real con self:false.
function sala() {
  const salas = new Map();
  return (nombre, { onMsg, onEstado }) => {
    const s = salas.get(nombre) || new Set(); salas.set(nombre, s);
    const yo = { onMsg }; s.add(yo);
    queueMicrotask(() => onEstado('conectado'));
    return { enviar: (d) => { s.forEach((x) => x !== yo && x.onMsg(structuredClone(d))); return true; }, cerrar: () => s.delete(yo) };
  };
}
const tic = () => new Promise((r) => setTimeout(r, 0));
const E = { item: 'a', key: 'G', sec: null };

test('el que sigue recibe canción, tono y sección, aunque entre después', async (t) => {
  const canal = sala(), a = new EnVivo({ canal, yo: 'a' }), b = new EnVivo({ canal, yo: 'b' });
  t.after(() => { a.salir(); b.salir(); });
  a.dirigir('s1', E); await tic();
  a.publicar({ item: 'c', key: 'A' });
  b.seguir('s1'); await tic();
  a._pulso();
  assert.deepEqual(b.estado, { item: 'c', key: 'A', sec: null });
  a.publicar({ sec: 3 });
  assert.equal(b.estado.sec, 3);
});

test('no se mezclan servicios distintos ni se aceptan mensajes raros', async (t) => {
  const canal = sala(), a = new EnVivo({ canal, yo: 'a' }), b = new EnVivo({ canal, yo: 'b' });
  t.after(() => { a.salir(); b.salir(); });
  b.seguir('s2'); a.dirigir('s1', E); await tic();
  assert.equal(b.estado, null);
  for (const m of [null, 'x', { de: 'z' }, { de: 'z', desde: 1, item: 4, key: 'G' }]) b._recibir(m);
  assert.equal(b.estado, null);
});

test('si otro toma el mando, el primero pasa a seguirlo y nadie tironea', async (t) => {
  let h = 100;
  const canal = sala(), mk = (yo) => new EnVivo({ canal, yo, ahora: () => h });
  const a = mk('a'), b = mk('b'), c = mk('c');
  t.after(() => [a, b, c].forEach((x) => x.salir()));
  a.dirigir('s', E); c.seguir('s'); await tic();
  h = 10000; b.dirigir('s', { ...E, item: 'z' }); await tic();
  assert.equal(a.rol, 'sigue'); assert.equal(b.rol, 'dirige');
  assert.equal(c.estado.item, 'z');
  c._recibir({ de: 'a', desde: 100, ...E }); // un mensaje atrasado del anterior
  assert.equal(c.estado.item, 'z');
});

test('avisa cuando el que dirige termina o se pierde, y se recupera', async (t) => {
  let h = 0; const vistos = [];
  const canal = sala(), a = new EnVivo({ canal, yo: 'a', ahora: () => h }), b = new EnVivo({ canal, yo: 'b', ahora: () => h });
  t.after(() => { a.salir(); b.salir(); });
  h = 1; b.on((x) => vistos.push(x)); b.seguir('s'); a.dirigir('s', E); await tic();
  h = 20000; b._pulso(); assert.ok(vistos.includes('perdido'));
  a._pulso(); assert.equal(b.perdido, false);
  a.salir(); assert.ok(vistos.includes('fin')); assert.equal(b.estado, null);
});

test('tomar el mando funciona aunque este reloj vaya atrasado', async (t) => {
  const canal = sala(), a = new EnVivo({ canal, yo: 'a', ahora: () => 900000 }), b = new EnVivo({ canal, yo: 'b', ahora: () => 5 });
  t.after(() => { a.salir(); b.salir(); });
  a.dirigir('s', E); await tic(); a._tomado = 0;
  b.dirigir('s', { ...E, item: 'z' }); await tic();
  a._pulso();
  assert.equal(b.rol, 'dirige'); assert.equal(a.rol, 'sigue');
  b._pulso(); assert.equal(a.estado.item, 'z');
});

test('quien sigue sabe a quién, y un teléfono anterior sin nombre no estorba', () => {
  const s = new EnVivo({ canal: () => ({ enviar() {}, cerrar() {} }), yo: 'b' });
  s.seguir('x');
  s._recibir({ de: 'a', desde: 1, item: 'i', key: 'G', quien: 'Anto' });
  assert.equal(s.dirige, 'Anto');
  s._recibir({ de: 'a', desde: 1, item: 'i', key: 'G' });
  assert.equal(s.dirige, '');
  s.salir();
});
