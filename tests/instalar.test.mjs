import test from 'node:test';
import assert from 'node:assert/strict';
import { donde } from '../js/instalar.js';

test('el aviso de instalar sale solo en teléfonos, sin instalar y si no se cerró', () => {
  const iph = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X)', and = 'Mozilla/5.0 (Linux; Android 15; Pixel 8)';
  assert.equal(donde({ ua: iph }), 'iphone');
  assert.equal(donde({ ua: and }), 'android');
  assert.equal(donde({ ua: iph, instalada: true }), '');
  assert.equal(donde({ ua: and, cerrado: true }), '');
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.equal(donde({ ua: mac }), '');
  assert.equal(donde({ ua: mac, dedos: 5 }), 'iphone'); // iPad
});
