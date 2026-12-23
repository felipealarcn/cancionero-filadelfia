import test from 'node:test';
import assert from 'node:assert/strict';
import { adivinarTono, importChordPro } from '../js/chordpro.js';
import { transposeChordText, transposeKey, KEYS_MAJOR } from '../js/chords.js';
const casos = [
  ['C G D Em C G D G', 'G'], ['Em C G D Em C G D', 'G'], ['D A Bm G', 'D'], ['Am F C G Am F C G', 'C'], ['G F C G', 'G'],
  ['Am Dm E7 Am', 'Am'], ['Em Am B7 Em', 'Em'], ['G G7 C G Em D G', 'G'], ['F Bb C7 F Dm Gm C F', 'F'], ['A E F#m D', 'A'],
  ['Bm G D A Bm G D A D', 'D'], ['E B C#m A E', 'E'], ['C F G C Am Dm G7 C', 'C'], ['Do Sol Lam Fa', 'C'], ['D A', 'D'], ['Em', 'Em'], ['A#', 'Bb'], ['', ''],
];
const texto = (p) => p.split(' ').filter(Boolean).map((c) => `[${c}]la`).join(' ');
test('deduce el tono de progresiones comunes', () => { for (const [p, k] of casos) assert.equal(adivinarTono(texto(p)), k, p); });
test('da lo mismo en los 12 tonos', () => {
  for (const [p, k] of casos.filter(([x]) => x && !/Do|#/.test(x))) for (let s = 0; s < 12; s++) {
    const t = p.split(' ').map((c) => transposeChordText(c, s, true, 'abc')).join(' ');
    assert.equal(adivinarTono(texto(t)), transposeKey(k, s), `${p} +${s}`);
  }
  assert.equal(KEYS_MAJOR.length, 12);
});
test('ChordPro: manda {key}, con el nombre de la app; sin él se deduce', () => {
  assert.equal(importChordPro('{key: Sol}\n[C]a').meta.key, 'G');
  assert.equal(importChordPro('{title: x}\n[C]a [G]b [D]c [G]d').meta.key, 'G');
});
