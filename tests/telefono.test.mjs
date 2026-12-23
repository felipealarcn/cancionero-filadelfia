import test from 'node:test';
import assert from 'node:assert/strict';
import { telWhatsApp } from '../js/telefono.js';

test('celulares chilenos con y sin código de país', () => {
  for (const t of ['+56 9 1234 5678', '56912345678', '9 1234 5678', '09-1234-5678', '1234 5678', '0056 9 1234 5678']) assert.equal(telWhatsApp(t), '56912345678', t);
});
test('números de otros países y vacío', () => {
  assert.equal(telWhatsApp('+54 9 11 1234 5678'), '5491112345678');
  assert.equal(telWhatsApp('+1 (305) 555-0100'), '13055550100');
  assert.equal(telWhatsApp(''), ''); assert.equal(telWhatsApp(null), '');
});
