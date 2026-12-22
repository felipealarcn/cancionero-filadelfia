import { test } from 'node:test';
import assert from 'node:assert/strict';
import { durTexto, leerDur } from '../js/duracion.js';

test('duración: se escribe como sea y se muestra igual', () => {
  for (const [t, s] of [['4:30', 270], ['430', 270], ['4.05', 245], ['4', 240], ['12:00', 720], ['', 0], ['4:75', null], ['hola', null], ['0:05', null]]) assert.equal(leerDur(t), s, t);
  for (const s of [60, 245, 270]) assert.equal(leerDur(durTexto(s)), s);
  assert.equal(durTexto(undefined), '');
});
