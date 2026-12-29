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

import { ordenar } from '../js/pdf.js';
import { ponerAcordes } from '../js/poner-acordes.js';
test('una hoja de internet queda ordenada: sin tablaturas ni datos, una parte por título', () => {
  const r = ordenar('Grupo X\nComposición de: Alguien\n\n[Intro] C  G\nC  G\n\n[Tab - Intro]\n\nParte 1 de 2\n\n[Primeira Parte]\n\n   C\nManzana verde\n\n   G\nLluvia tibia\n\n[Refrão]\n\nCanta el gallo\n\nC                    G');
  assert.equal(r.autor, 'Grupo X');
  assert.equal(r.texto, '[Intro]\nC  G\n\n[Verso 1]\n   C\nManzana verde\n   G\nLluvia tibia\n\n[Coro]\nCanta el gallo');
});
test('los acordes del PDF se ponen sobre la letra que ya está, aunque allá venga junta', () => {
  const r = ponerAcordes(['Manzana verde\nSobre la mesa', 'Otra cosa distinta'], [{ text: '[C]Manzana verde, [G]sobre la [D]mesa' }]);
  assert.deepEqual(r.textos, ['[C]Manzana verde\n[G]Sobre la [D]mesa', 'Otra cosa distinta']);
  assert.deepEqual([r.puestas, r.total], [2, 3]);
});
