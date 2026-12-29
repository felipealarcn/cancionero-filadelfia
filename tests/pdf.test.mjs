import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoDePaginas } from '../js/pdf.js';
import { importPlainText } from '../js/chordpro.js';

const t = (str, x, y, h = 10) => ({ str, x, y, w: str.length * h * 0.5, h });
test('un PDF con acordes encima queda con cada acorde en su sílaba, con título y tono', () => {
  const r = textoDePaginas([{ ancho: 600, trozos: [
    t('Canto de Prueba', 50, 790, 20), t('Tono: Re', 50, 760),
    t('Coro', 50, 720), t('D', 50, 700), t('A', 115, 700), t('Manzana verde sobre la mesa', 50, 688),
  ] }]);
  assert.equal(r.titulo, 'Canto de Prueba');
  assert.equal(r.tono, 'Re');
  assert.deepEqual(importPlainText(r.texto).sections.map((s) => [s.name, s.text]), [['Coro', '[D]Manzana verde [A]sobre la mesa']]);
});
test('un PDF sin texto (una foto) no inventa nada', () => {
  assert.equal(textoDePaginas([{ ancho: 600, trozos: [] }]).texto, '');
});
