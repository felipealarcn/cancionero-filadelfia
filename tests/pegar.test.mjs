import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText as p } from '../js/chordpro.js';

test('el tono sale bien aunque el primer acorde sea raro', () => {
  for (const [t, k] of [['G/B', 'G'], ['Re/Fa#', 'D'], ['F#m7b5', 'F#m'], ['Bb', 'Bb'], ['Lam', 'Am'], ['Cmaj7', 'C']]) assert.equal(p(`${t}   C\nhola mundo`).key, k, t);
});
test('N.C., x2 y % no estropean la línea de acordes', () => {
  assert.equal(p('N.C.      G\nhola mundo').key, 'G');
  assert.match(p('N.C.      G\nhola mundo').sections[0].text, /\[N\.C\.\].*\[G\]/);
  assert.match(p('G  C  x2\nhola mundo amor').sections[0].text, /\[G\].*\[C\].*\[x2\]/);
  assert.equal(p('x2 - %\nhola').sections[0].text.includes('['), false);
});
test('«Intro: G D Em C» es una sección con acordes', () => {
  const r = p('Intro: G D Em C\nVerso 1\nG\nhola');
  assert.deepEqual(r.sections.map((s) => [s.name, s.text]), [['Intro', '[G] [D] [Em] [C]'], ['Verso 1', '[G]hola']]);
  assert.equal(p('Dijo: A\nhola').sections.length, 1);
});
