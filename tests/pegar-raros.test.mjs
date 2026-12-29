import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlainText, lineasDudosas, headerName } from '../js/chordpro.js';
import { parseChord, scaleNotes, diatonic } from '../js/chords.js';
import { enteras } from '../js/chart.js';
const leer = (t) => { const r = importPlainText(t); return r.order.map((o) => { const s = r.sections.find((x) => x.id === o.s); return [s.name, s.text]; }); };

test('el título y los acordes en la misma línea', () => {
  assert.deepEqual(leer('[Intro] G  D/F#  Em7  C7M\n\n[Primera Parte]\nG      D\nSanto, santo'), [['Intro', '[G] [D/F#] [Em7] [C7M]'], ['Primera parte', '[G]Santo, [D]santo']]);
  assert.deepEqual(leer('[Intro] G D\nEm C\n\nC\nhola'), [['Intro', '[G] [D]\n[Em] [C]'], ['Parte 1', '[C]hola']]);
  assert.deepEqual(leer('[Intro] G D\nEm\nhola'), [['Intro', '[G] [D]'], ['Parte 1', '[Em]hola']]);
  assert.deepEqual(leer('[Coro] Santo, santo\nes el Señor'), [['Coro', 'Santo, santo\nes el Señor']]);
  assert.deepEqual(leer('[G]Santo [D]es'), [['Parte 1', '[G]Santo [D]es']]);
});
test('acordes con º, tensiones entre paréntesis y barras', () => {
  for (const c of ['Ebº', 'A7(9)', 'A7(4/9)', 'G7(b9)', 'C6/9', 'F#º7']) assert.ok(parseChord(c, true), c);
  assert.deepEqual(leer('Coro\n| Ebº | A7(9) | D/C  N.C. |')[0][1], '[Ebº] [A7(9)] [D/C] [N.C.]');
});
test('títulos entre corchetes que no son acordes', () => {
  assert.equal(headerName('[Primera Parte]'), 'Primera parte');
  assert.equal(headerName('[Riff]'), 'Riff');
  for (const x of ['[Em]', '[Sol]', '[N.C.]', '[Dm7 G7]', 'Primera vez que canto']) assert.equal(headerName(x), null, x);
});
test('avisa lo que parece acorde y no se entendió, y no molesta con la letra', () => {
  assert.deepEqual(lineasDudosas('G D Emx C\nSanto es el Señor\nLa casa del Rey\nG D Em C'), ['G D Emx C']);
  assert.deepEqual(lineasDudosas('hola', [{ text: '[Hm7x]hola [G]tú' }]), ['[Hm7x]']);
  assert.deepEqual(lineasDudosas('Si mi pueblo se humilla\nA Dios sea la gloria\nIntro: G D'), []);
});
test('la escala usa una letra por nota', () => {
  assert.equal(scaleNotes('F#').join(' '), 'F# G# A# B C# D# E#');
  assert.equal(scaleNotes('Ebm').join(' '), 'Eb F Gb Ab Bb Cb Db');
  assert.equal(scaleNotes('Bb').join(' '), 'Bb C D Eb F G A');
  assert.equal(diatonic('F#')[6].chord, 'E#dim');
});
test('una palabra con un acorde al medio no se parte', () => {
  const s = [{ chord: 'A', text: 'santo, te a' }, { chord: 'D', text: 'doro reverente' }], r = enteras(s);
  assert.deepEqual(r.map((x) => [x.chord, x.text, !!x.junto]), [['A', 'santo, te ', false], [null, 'a', false], ['D', 'doro ', true], [null, 'reverente', false]]);
  const t = [{ chord: 'G', text: 'hola ' }, { chord: 'D', text: 'mundo' }]; assert.deepEqual(enteras(t), t);
  for (const x of [s, t, [{ chord: 'C#m7', text: 'a a' }, { chord: 'G', text: 'b' }, { chord: 'A', text: 'c d e' }]]) assert.equal(enteras(x).map((y) => y.text).join(''), x.map((y) => y.text).join(''));
});
