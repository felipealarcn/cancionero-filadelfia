import test from 'node:test';
import assert from 'node:assert/strict';
import { enDireccionVieja, NUEVA } from '../js/mudanza.js';

test('el aviso sale solo en la dirección anterior', () => {
  assert.equal(enDireccionVieja(new URL('https://felipealarcn.github.io/cancionero-filadelfia/')), true);
  assert.equal(enDireccionVieja(new URL(NUEVA)), false);
  assert.equal(enDireccionVieja(new URL('http://localhost:8792/')), false);
});
