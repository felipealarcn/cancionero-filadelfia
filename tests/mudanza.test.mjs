import test from 'node:test';
import assert from 'node:assert/strict';
import { direccion, enDireccionVieja, NUEVA } from '../js/mudanza.js';

test('el aviso sale solo en la dirección anterior', () => {
  assert.equal(enDireccionVieja(new URL('https://felipealarcn.github.io/cancionero-filadelfia/')), true);
  assert.equal(enDireccionVieja(new URL(NUEVA)), false);
  assert.equal(enDireccionVieja(new URL('http://localhost:8792/')), false);
});
test('los enlaces que se comparten llevan siempre a la dirección nueva', () => {
  assert.equal(direccion(new URL('https://felipealarcn.github.io/cancionero-filadelfia/?r=1#/set/a')), NUEVA);
  assert.equal(direccion(new URL(NUEVA + '#/song/b')), NUEVA);
  assert.equal(direccion(new URL('http://localhost:8792/?u=x#/')), 'http://localhost:8792/');
});
