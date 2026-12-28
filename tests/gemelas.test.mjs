import test from 'node:test';
import assert from 'node:assert/strict';
import { sigueA, rellenar, cambiarTexto, nombreVariante, conAcordes } from '../js/gemelas.js';

const s = (id, name, text) => ({ id, name, text });
const L = 'Señor tu voluntad\nMe quiero perder';
const C = '[F]Señor tu [C]voluntad\nMe quiero [G]perder';

test('una repetida sin acordes toma los de la misma letra, aunque el número o la puntuación cambien', () => {
  const song = { sections: [s(1, 'Verso 2', C), s(2, 'Verso 3', 'Señor, Tu voluntad\nMe quiero perder.')] };
  assert.equal(sigueA(song, song.sections[1]), song.sections[0]);
  assert.equal(rellenar(song).length, 1);
  assert.equal(song.sections[1].text, '[F]Señor, Tu [C]voluntad\nMe quiero [G]perder.');
});

test('otro tipo de parte u otra letra no se toca', () => {
  const song = { sections: [s(1, 'Coro', C), s(2, 'Puente', L), s(3, 'Coro', 'Otra cosa distinta')] };
  assert.deepEqual(rellenar(song), []);
});

test('al poner acordes en la primera, las repetidas van quedando iguales', () => {
  const song = { sections: [s(1, 'Coro', L), s(2, 'Coro', L)] }, [a, b] = song.sections;
  cambiarTexto(song, a, '[F]' + L);
  cambiarTexto(song, a, C);
  assert.equal(b.text, C);
  assert.equal(b.name, 'Coro');
});

test('una que se cambia aparte toma otro nombre, no arrastra a las demás y lo recupera al volver', () => {
  const song = { sections: [s(1, 'Coro', C), s(2, 'Coro', C), s(3, 'Coro', C)] }, [a, b, c] = song.sections;
  b.propia = true;
  cambiarTexto(song, b, C.replace('[G]', '[Am]'));
  assert.equal(b.name, 'Coro 2');
  assert.equal(a.text, C);
  assert.equal(c.text, C);
  cambiarTexto(song, a, C.replace('[F]', '[Dm]'));
  assert.match(c.text, /\[Dm\]/);
  assert.match(b.text, /\[Am\]/);
  cambiarTexto(song, b, a.text);
  assert.equal(b.name, 'Coro');
});

test('las que ya tenían acordes distintos quedan como están', () => {
  const song = { sections: [s(1, 'Coro', C), s(2, 'Coro', '[Am]' + L)] };
  cambiarTexto(song, song.sections[0], C.replace('[F]', '[Dm]'));
  assert.equal(song.sections[1].text, '[Am]' + L);
  assert.ok(conAcordes(song.sections[1]));
});

test('nombres de las variantes', () => {
  const song = (...n) => ({ sections: n.map((name, i) => s(i, name, '')) });
  assert.equal(nombreVariante(song('Coro 1'), 'Coro 1'), 'Coro 2');
  assert.equal(nombreVariante(song('Coro 1', 'Coro 2'), 'Coro 1'), 'Coro 1*');
  assert.equal(nombreVariante(song('Coro', 'Coro 2', 'Coro*'), 'Coro'), 'Coro**');
});
