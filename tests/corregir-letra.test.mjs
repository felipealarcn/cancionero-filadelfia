import { test } from 'node:test';
import assert from 'node:assert/strict';
import { separar, corregirLetra } from '../js/tocar-acordes.js';

const poner = ({ letra, acordes }) => [...acordes].sort((x, y) => y.pos - x.pos).reduce((s, x) => s.slice(0, x.pos) + `[${x.chord}]` + s.slice(x.pos), letra);
const corregir = (antes, nueva) => poner(corregirLetra(separar(antes), nueva));

test('escribir antes, en medio y después: el acorde sigue en su letra', () => {
  assert.equal(corregir('[G]Oh, qué ami[C]go', 'Oh, qué buen amigo'), '[G]Oh, qué buen ami[C]go');
  assert.equal(corregir('[G]Oh, qué ami[C]go', 'Oh, qué amigo fiel'), '[G]Oh, qué ami[C]go fiel');
});
test('dos cambios de una vez (signos al principio y al final)', () => {
  assert.equal(corregir('[G]Oh, qué ami[C]go\nÉl lle[D]vó', '¡Oh, qué amigo!\nÉl llevó'), '¡[G]Oh, qué ami[C]go!\nÉl lle[D]vó');
});
test('borrar una palabra se lleva solo su acorde', () => {
  assert.equal(corregir('[G]Santo [C]santo [D]Señor', 'Santo Señor').match(/\[\w+\]/g).length, 2);
  assert.equal(corregir('[G]Gloria [C]a [D]Dios', 'Gloria a '), '[G]Gloria [C]a ');
});
test('cambiar una palabra por otra deja su acorde ahí', () => {
  assert.equal(corregir('Tu [G]amor es fiel', 'Tu gozo es fiel'), 'Tu [G]gozo es fiel');
});
test('ningún acorde queda fuera de la letra ni desordenado', () => {
  let s = 7; const r = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n, L = 'ab cd\n';
  const t = (n) => Array.from({ length: n }, () => L[r(L.length)]).join('');
  for (let i = 0; i < 3000; i++) {
    const letra = t(r(14)), acordes = [...new Set(Array.from({ length: 4 }, () => r(letra.length + 1)))].sort((x, y) => x - y).map((pos) => ({ pos, chord: 'G' }));
    const nueva = t(r(14)), q = corregirLetra({ letra, acordes }, nueva).acordes.map((x) => x.pos);
    assert.ok(q.every((p, k) => p >= 0 && p <= nueva.length && (!k || p >= q[k - 1])), JSON.stringify({ letra, nueva, acordes, q }));
  }
});
