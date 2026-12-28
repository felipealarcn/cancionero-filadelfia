// La foto de perfil: solo imágenes chicas en JPEG, y viaja con la ficha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotoValida, recorte } from '../js/foto.js';
import { publica, Store, MemoryAdapter } from '../js/store.js';

test('solo se acepta un JPEG chico', () => {
  assert.ok(fotoValida('data:image/jpeg;base64,AAAA'));
  for (const mala of ['', 'data:image/svg+xml;base64,AAAA', 'https://x/y.jpg', 'data:image/jpeg;base64,AA"><img', `data:image/jpeg;base64,${'A'.repeat(70000)}`, null, 3]) assert.ok(!fotoValida(mala));
});
test('recorta el cuadrado del centro', () => assert.deepEqual(recorte(400, 200), { x: 100, y: 0, lado: 200 }));
test('la ficha comparte la foto, nunca el número; quitarla manda vacío', async () => {
  const s = new Store(new MemoryAdapter()); await s.ready;
  const p = s.savePerson({ name: 'Ana', roles: [], phone: '912345678', foto: 'data:image/jpeg;base64,AAAA' });
  assert.equal(publica('person', p).foto, 'data:image/jpeg;base64,AAAA'); assert.ok(!('phone' in publica('person', p)));
  s.savePerson({ ...p, foto: '' }); assert.equal(publica('person', s.person(p.id)).foto, '');
  assert.ok(!('foto' in publica('person', s.savePerson({ name: 'Beto', roles: [] }))));
});
